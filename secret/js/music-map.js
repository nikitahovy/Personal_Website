/* ========================================
   MUSIC NODE MAP
   Data source: MusicBrainz WS/2 (CORS-enabled, no key)
   ======================================== */

(() => {
    const MB_BASE = 'https://musicbrainz.org/ws/2';
    const MB_LINK = 'https://musicbrainz.org';
    const MB_DELAY = 650; // ms between MB requests (polite + snappy)

    // ---------- State ----------
    const state = {
        nodes: [],
        links: [],
        nodeById: new Map(),
        expanded: new Set(),
        searchType: 'artist',
        nodeColors: {},
    };

    // MusicBrainz throttled queue
    const mbQueue = [];
    let mbBusy = false;

    // D3 refs
    let simulation, svg, gZoom, gLinks, gNodes, gLabels, zoom;
    let width = 0, height = 0;

    // DOM refs — filled in on DOMContentLoaded
    const DOM = {};

    function init() {
        // Query all DOM refs AFTER parse
        DOM.searchBar = $('#search-bar');
        DOM.searchInput = $('#search-input');
        DOM.searchResults = $('#search-results');
        DOM.typeBtns = document.querySelectorAll('.type-btn');
        DOM.emptyState = $('#graph-empty');
        DOM.loading = $('#graph-loading');
        DOM.loadingLabel = $('#loading-label');
        DOM.panel = $('#node-panel');
        DOM.panelType = $('#panel-type');
        DOM.panelTitle = $('#panel-title');
        DOM.panelBody = $('#panel-body');
        DOM.panelLink = $('#panel-link');
        DOM.panelClose = $('#panel-close');
        DOM.reset = $('#reset-btn');
        DOM.nodeCount = $('#node-count');
        DOM.edgeCount = $('#edge-count');

        // Read colors AFTER CSS has parsed
        state.nodeColors = {
            root:     getCSS('--node-root')     || '#ff6b6b',
            artist:   getCSS('--node-artist')   || '#00f0ff',
            album:    getCSS('--node-album')    || '#ff00c8',
            track:    getCSS('--node-track')    || '#ffffff',
            genre:    getCSS('--node-genre')    || '#ffc93c',
            member:   getCSS('--node-member')   || '#9d4edd',
            related:  getCSS('--node-related')  || '#3aff8c',
            producer: getCSS('--node-producer') || '#ff9f40',
            writer:   getCSS('--node-writer')   || '#4cc9f0',
            label:    getCSS('--node-label')    || '#e0aaff',
        };

        if (typeof d3 === 'undefined') {
            showGlobalError('D3 failed to load. Check your network and refresh.');
            return;
        }

        initSVG();
        bindSearch();
        bindTypeToggle();
        bindPanel();
        bindReset();
        window.addEventListener('resize', onResize);
    }

    function showGlobalError(msg) {
        const el = document.createElement('div');
        el.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#300;border:1px solid #f66;color:#fee;padding:0.75rem 1.25rem;font-family:monospace;font-size:0.85rem;z-index:9999;';
        el.textContent = msg;
        document.body.appendChild(el);
    }

    // ---------- Helpers ----------
    const $ = (sel) => document.querySelector(sel);
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    function getCSS(name) {
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || '';
    }

    function esc(str) {
        return String(str ?? '').replace(/[&<>"']/g, s => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[s]));
    }

    function truncate(str, n) {
        if (!str) return '';
        return str.length > n ? str.slice(0, n - 1) + '…' : str;
    }

    function msToTime(ms) {
        if (!ms) return null;
        const s = Math.round(ms / 1000);
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }

    // ---------- MusicBrainz fetch queue ----------
    function mbFetch(path) {
        return new Promise((resolve, reject) => {
            mbQueue.push({ path, resolve, reject });
            pumpQueue();
        });
    }

    async function pumpQueue() {
        if (mbBusy) return;
        mbBusy = true;
        while (mbQueue.length) {
            const { path, resolve, reject } = mbQueue.shift();
            try {
                const url = `${MB_BASE}${path}${path.includes('?') ? '&' : '?'}fmt=json`;
                const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
                if (!res.ok) throw new Error(`MB ${res.status}`);
                resolve(await res.json());
            } catch (e) {
                reject(e);
            }
            if (mbQueue.length) await sleep(MB_DELAY);
        }
        mbBusy = false;
    }

    // ---------- SVG / D3 ----------
    function initSVG() {
        const svgEl = $('#graph');
        const rect = svgEl.getBoundingClientRect();
        width = rect.width || 800;
        height = rect.height || 500;

        svg = d3.select(svgEl);
        svg.selectAll('*').remove();

        const defs = svg.append('defs');
        const filter = defs.append('filter')
            .attr('id', 'mm-glow')
            .attr('x', '-60%').attr('y', '-60%')
            .attr('width', '220%').attr('height', '220%');
        filter.append('feGaussianBlur').attr('stdDeviation', '2.5').attr('result', 'blur');
        const merge = filter.append('feMerge');
        merge.append('feMergeNode').attr('in', 'blur');
        merge.append('feMergeNode').attr('in', 'SourceGraphic');

        gZoom = svg.append('g').attr('class', 'zoom-layer');
        gLinks = gZoom.append('g').attr('class', 'links');
        gNodes = gZoom.append('g').attr('class', 'nodes');
        gLabels = gZoom.append('g').attr('class', 'labels');

        zoom = d3.zoom()
            .scaleExtent([0.3, 4])
            .on('zoom', (e) => gZoom.attr('transform', e.transform));
        svg.call(zoom);

        simulation = d3.forceSimulation()
            .force('link', d3.forceLink().id(d => d.id).distance(d => d.distance || 90).strength(0.5))
            .force('charge', d3.forceManyBody().strength(-340))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collide', d3.forceCollide().radius(d => (d.radius || 18) + 8))
            .on('tick', onTick);
    }

    function onResize() {
        if (!simulation) return;
        const rect = $('#graph').getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        simulation.force('center', d3.forceCenter(width / 2, height / 2));
        simulation.alpha(0.3).restart();
    }

    // ---------- Search ----------
    function bindSearch() {
        let debounceT;
        DOM.searchInput.addEventListener('input', (e) => {
            const q = e.target.value.trim();
            clearTimeout(debounceT);
            if (!q) {
                hideResults();
                return;
            }
            // immediate feedback
            showResults(`<div class="result-status">Searching…</div>`);
            setSearchLoading(true);
            debounceT = setTimeout(() => runSearch(q), 280);
        });

        DOM.searchInput.addEventListener('focus', () => {
            if (DOM.searchResults.innerHTML.trim()) {
                DOM.searchResults.classList.add('active');
            }
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-shell')) hideResults();
        });

        // Enter key → click first result
        DOM.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const first = DOM.searchResults.querySelector('.result-item');
                if (first) first.click();
            } else if (e.key === 'Escape') {
                hideResults();
            }
        });
    }

    function bindTypeToggle() {
        DOM.typeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                DOM.typeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.searchType = btn.dataset.type;
                const q = DOM.searchInput.value.trim();
                if (q) runSearch(q);
            });
        });
    }

    function bindPanel() {
        DOM.panelClose.addEventListener('click', () => DOM.panel.hidden = true);
    }

    function bindReset() {
        DOM.reset.addEventListener('click', () => {
            state.nodes = [];
            state.links = [];
            state.nodeById.clear();
            state.expanded.clear();
            render();
            DOM.emptyState.classList.remove('hidden');
            DOM.panel.hidden = true;
        });
    }

    async function runSearch(query) {
        setSearchLoading(true);
        try {
            const type = state.searchType;
            const q = `"${query.replace(/"/g, '')}"`;
            const path = `/${type}/?query=${encodeURIComponent(q)}&limit=8`;
            const data = await mbFetch(path);
            const items = type === 'artist'        ? (data.artists || [])
                        : type === 'release-group' ? (data['release-groups'] || [])
                        :                            (data.recordings || []);
            if (!items.length) {
                showResults(`<div class="result-empty">No results for "${esc(query)}"</div>`);
                return;
            }
            const html = items.map(item => {
                if (type === 'artist') {
                    const meta = [item.country, item.disambiguation].filter(Boolean).join(' · ');
                    return `<div class="result-item" data-id="${item.id}" data-kind="artist" data-name="${esc(item.name)}">
                        <span class="result-name">${esc(item.name)}</span>
                        <span class="result-meta">${esc(meta || 'artist')}</span>
                    </div>`;
                } else if (type === 'release-group') {
                    const primary = item['primary-type'] || 'release';
                    const by = (item['artist-credit'] || []).map(a => a.name).join(', ');
                    return `<div class="result-item" data-id="${item.id}" data-kind="album" data-name="${esc(item.title)}" data-artist="${esc(by)}">
                        <span class="result-name">${esc(item.title)} <span style="color:rgba(255,255,255,0.4)">— ${esc(by)}</span></span>
                        <span class="result-meta">${esc(primary)}</span>
                    </div>`;
                } else {
                    // recording (song)
                    const by = (item['artist-credit'] || []).map(a => a.name).join(', ');
                    const len = msToTime(item.length) || '';
                    return `<div class="result-item" data-id="${item.id}" data-kind="song" data-name="${esc(item.title)}" data-artist="${esc(by)}">
                        <span class="result-name">${esc(item.title)} <span style="color:rgba(255,255,255,0.4)">— ${esc(by)}</span></span>
                        <span class="result-meta">${esc(len || 'song')}</span>
                    </div>`;
                }
            }).join('');
            showResults(html);
            DOM.searchResults.querySelectorAll('.result-item').forEach(el => {
                el.addEventListener('click', () => {
                    hideResults();
                    DOM.searchInput.value = el.dataset.name;
                    seedGraph(el.dataset);
                });
            });
        } catch (err) {
            showResults(`<div class="result-empty">Search failed: ${esc(err.message)}</div>`);
        } finally {
            setSearchLoading(false);
        }
    }

    function showResults(html) {
        DOM.searchResults.innerHTML = html;
        DOM.searchResults.classList.add('active');
    }

    function hideResults() {
        DOM.searchResults.classList.remove('active');
    }

    function setSearchLoading(on) {
        DOM.searchBar.classList.toggle('is-loading', on);
    }

    // ---------- Graph seeding & expansion ----------
    async function seedGraph(data) {
        state.nodes = [];
        state.links = [];
        state.nodeById.clear();
        state.expanded.clear();
        DOM.emptyState.classList.add('hidden');
        DOM.panel.hidden = true;

        // Map the result kind to the internal kind the expander uses.
        // 'song' results are MB recordings → expand as track.
        const internalKind = data.kind === 'song' ? 'track' : data.kind;
        const rootNode = addNode({
            id: data.id,
            name: data.name,
            kind: 'root',
            originalKind: internalKind,
            mbid: data.id,
            radius: 26,
        });
        render();
        await expandNode(rootNode);
    }

    async function expandNode(node) {
        if (state.expanded.has(node.id)) {
            selectNode(node);
            return;
        }
        state.expanded.add(node.id);
        showLoading(true, `Expanding ${node.name}…`);

        try {
            // Use originalKind when present (root + promoted nodes) so we always
            // dispatch to the correct expander regardless of the visual kind.
            const kind = node.originalKind || node.kind;
            const artistKinds = ['artist', 'member', 'related', 'producer', 'writer'];
            if (artistKinds.includes(kind)) {
                await expandArtist(node);
            } else if (kind === 'album') {
                await expandAlbum(node);
            } else if (kind === 'genre') {
                await expandGenre(node);
            } else if (kind === 'track') {
                await expandTrack(node);
            } else if (kind === 'label') {
                await expandLabel(node);
            }
        } catch (e) {
            console.warn('expand failed', e);
        } finally {
            showLoading(false);
            selectNode(node);
            render();
        }
    }

    async function expandArtist(node) {
        const inc = 'release-groups+artist-rels+tags';
        const data = await mbFetch(`/artist/${node.mbid}?inc=${inc}`);
        node.details = data;

        const rgs = (data['release-groups'] || [])
            .filter(rg => rg['primary-type'] === 'Album')
            .sort((a, b) => (a['first-release-date'] || '').localeCompare(b['first-release-date'] || ''))
            .slice(0, 10);
        rgs.forEach(rg => {
            const albumNode = addNode({
                id: rg.id,
                name: rg.title,
                kind: 'album',
                mbid: rg.id,
                radius: 14,
                details: { year: (rg['first-release-date'] || '').slice(0, 4) },
            });
            addLink(node.id, albumNode.id, 'released');
        });

        const rels = (data.relations || []).filter(r => r['target-type'] === 'artist');
        const seen = new Set();
        rels.slice(0, 12).forEach(r => {
            const other = r.artist;
            if (!other || seen.has(other.id)) return;
            seen.add(other.id);
            const relKind = /member/i.test(r.type) ? 'member' : 'related';
            const relNode = addNode({
                id: other.id,
                name: other.name,
                kind: relKind,
                originalKind: 'artist',
                mbid: other.id,
                radius: 12,
                details: { role: r.type, disambiguation: other.disambiguation },
            });
            addLink(node.id, relNode.id, r.type);
        });

        (data.tags || [])
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .forEach(t => {
                const id = `genre:${t.name}`;
                const g = addNode({
                    id, name: t.name, kind: 'genre', radius: 10,
                    details: { weight: t.count },
                });
                addLink(node.id, g.id, 'tagged');
            });
    }

    async function expandAlbum(node) {
        const rgData = await mbFetch(`/release-group/${node.mbid}?inc=artists+tags+releases`);
        node.details = rgData;

        (rgData['artist-credit'] || []).forEach(ac => {
            const artist = ac.artist;
            if (!artist) return;
            const a = addNode({
                id: artist.id,
                name: artist.name,
                kind: 'artist',
                originalKind: 'artist',
                mbid: artist.id,
                radius: 16,
                details: { disambiguation: artist.disambiguation },
            });
            addLink(a.id, node.id, 'by');
        });

        (rgData.tags || [])
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .forEach(t => {
                const id = `genre:${t.name}`;
                const g = addNode({
                    id, name: t.name, kind: 'genre', radius: 10,
                    details: { weight: t.count },
                });
                addLink(node.id, g.id, 'tagged');
            });

        const firstRelease = (rgData.releases || [])[0];
        if (firstRelease) {
            try {
                const relData = await mbFetch(
                    `/release/${firstRelease.id}?inc=recordings+artist-rels+labels`
                );

                // Production / songwriting credits from release-level artist rels
                const artistRels = (relData.relations || [])
                    .filter(r => r['target-type'] === 'artist' && r.artist);
                const seenCredits = new Set();
                artistRels.slice(0, 20).forEach(r => {
                    if (seenCredits.has(r.artist.id + ':' + r.type)) return;
                    seenCredits.add(r.artist.id + ':' + r.type);
                    const kind = categorizeReleaseRel(r.type);
                    const cn = addNode({
                        id: r.artist.id,
                        name: r.artist.name,
                        kind,
                        originalKind: 'artist',
                        mbid: r.artist.id,
                        radius: 11,
                        details: { role: r.type, disambiguation: r.artist.disambiguation },
                    });
                    addLink(node.id, cn.id, r.type);
                });

                // Record labels
                (relData['label-info'] || []).forEach(li => {
                    const label = li.label;
                    if (!label) return;
                    const ln = addNode({
                        id: `label:${label.id}`,
                        name: label.name,
                        kind: 'label',
                        mbid: label.id,
                        radius: 11,
                        details: {
                            catalog: li['catalog-number'] || undefined,
                            disambiguation: label.disambiguation,
                        },
                    });
                    addLink(node.id, ln.id, 'label');
                });

                // Tracks
                const media = relData.media || [];
                const tracks = media.flatMap(m => m.tracks || []).slice(0, 12);
                tracks.forEach(t => {
                    const recId = t.recording?.id;
                    const tid = recId ? `recording:${recId}` : `track:${t.id || t.title}`;
                    const tn = addNode({
                        id: tid,
                        name: t.title,
                        kind: 'track',
                        mbid: recId,
                        radius: 8,
                        details: { length: msToTime(t.length), position: t.number },
                    });
                    addLink(node.id, tn.id, 'track');
                });
            } catch (e) { console.warn('release details failed', e); }
        }
    }

    function categorizeReleaseRel(type) {
        if (!type) return 'producer';
        const t = type.toLowerCase();
        if (/compose|lyric|writ|librett|translat|arrange/.test(t)) return 'writer';
        if (/performer|vocal|instrument|featured/.test(t))       return 'artist';
        // default covers: producer, engineer, mix, mastering, recording, programming, etc.
        return 'producer';
    }

    // ---------- Genre / Track / Label expansion ----------
    async function expandGenre(node) {
        // Top artists tagged with this genre.
        const tag = node.name;
        const q = `tag:"${tag.replace(/"/g, '')}"`;
        const data = await mbFetch(`/artist/?query=${encodeURIComponent(q)}&limit=6`);
        (data.artists || []).forEach(a => {
            const n = addNode({
                id: a.id,
                name: a.name,
                kind: 'related',
                originalKind: 'artist',
                mbid: a.id,
                radius: 12,
                details: { country: a.country, disambiguation: a.disambiguation },
            });
            addLink(node.id, n.id, 'plays');
        });
    }

    async function expandTrack(node) {
        if (!node.mbid) return; // no recording id, nothing to fetch
        const data = await mbFetch(
            `/recording/${node.mbid}?inc=artist-rels+work-rels+artist-credits+releases`
        );
        node.details = { ...node.details, ...data };

        // Main performer(s) — artist credit on the recording
        (data['artist-credit'] || []).forEach(ac => {
            const a = ac.artist;
            if (!a) return;
            const n = addNode({
                id: a.id,
                name: a.name,
                kind: 'artist',
                originalKind: 'artist',
                mbid: a.id,
                radius: 14,
                details: { disambiguation: a.disambiguation },
            });
            addLink(n.id, node.id, 'by');
        });

        // Albums this recording appears on (dedupe by release-group when available)
        const seenAlbum = new Set();
        (data.releases || []).slice(0, 10).forEach(r => {
            const rg = r['release-group'];
            const aid = rg?.id || r.id;
            if (seenAlbum.has(aid)) return;
            seenAlbum.add(aid);
            const n = addNode({
                id: aid,
                name: rg?.title || r.title,
                kind: 'album',
                mbid: rg?.id || r.id,
                radius: 13,
                details: { year: (r.date || '').slice(0, 4) },
            });
            addLink(node.id, n.id, 'on');
        });

        // Performers / producers / engineers specifically on this recording
        const rels = (data.relations || []).filter(r => r['target-type'] === 'artist' && r.artist);
        const seen = new Set();
        rels.slice(0, 10).forEach(r => {
            const key = r.artist.id + ':' + r.type;
            if (seen.has(key)) return;
            seen.add(key);
            const kind = categorizeReleaseRel(r.type);
            const n = addNode({
                id: r.artist.id,
                name: r.artist.name,
                kind,
                originalKind: 'artist',
                mbid: r.artist.id,
                radius: 10,
                details: { role: r.type, disambiguation: r.artist.disambiguation },
            });
            addLink(node.id, n.id, r.type);
        });

        // Works → writers typically hang off of these. Pull work-level relations.
        const works = (data.relations || [])
            .filter(r => r['target-type'] === 'work' && r.work)
            .slice(0, 3);
        for (const w of works) {
            try {
                const workData = await mbFetch(`/work/${w.work.id}?inc=artist-rels`);
                (workData.relations || [])
                    .filter(r => r['target-type'] === 'artist' && r.artist)
                    .slice(0, 6)
                    .forEach(r => {
                        const key = r.artist.id + ':' + r.type;
                        if (seen.has(key)) return;
                        seen.add(key);
                        const n = addNode({
                            id: r.artist.id,
                            name: r.artist.name,
                            kind: 'writer',
                            originalKind: 'artist',
                            mbid: r.artist.id,
                            radius: 10,
                            details: { role: r.type },
                        });
                        addLink(node.id, n.id, r.type);
                    });
            } catch (e) { /* skip individual work failures */ }
        }
    }

    async function expandLabel(node) {
        if (!node.mbid) return;
        const data = await mbFetch(`/release-group?label=${node.mbid}&limit=8`);
        (data['release-groups'] || []).forEach(rg => {
            const n = addNode({
                id: rg.id,
                name: rg.title,
                kind: 'album',
                mbid: rg.id,
                radius: 13,
                details: { year: (rg['first-release-date'] || '').slice(0, 4) },
            });
            addLink(node.id, n.id, 'released');
        });
    }

    // ---------- Graph ops ----------
    function addNode(node) {
        if (state.nodeById.has(node.id)) {
            const existing = state.nodeById.get(node.id);
            if (node.kind === 'root') {
                existing.kind = 'root';
                existing.radius = Math.max(existing.radius || 14, node.radius || 14);
            }
            return existing;
        }
        const n = { ...node, radius: node.radius || 12 };
        state.nodes.push(n);
        state.nodeById.set(n.id, n);
        return n;
    }

    function addLink(sourceId, targetId, label) {
        if (sourceId === targetId) return;
        const exists = state.links.some(l =>
            (l.source === sourceId || l.source.id === sourceId) &&
            (l.target === targetId || l.target.id === targetId));
        if (exists) return;
        state.links.push({ source: sourceId, target: targetId, label });
    }

    // ---------- Render ----------
    function render() {
        const linkSel = gLinks.selectAll('line.link').data(state.links,
            d => `${linkId(d.source)}->${linkId(d.target)}`);
        linkSel.exit().remove();
        const linkEnter = linkSel.enter()
            .append('line')
            .attr('class', 'link')
            .attr('stroke-linecap', 'round');
        linkEnter.merge(linkSel);

        const nodeSel = gNodes.selectAll('g.node-group').data(state.nodes, d => d.id);
        nodeSel.exit().remove();
        const nodeEnter = nodeSel.enter()
            .append('g')
            .attr('class', 'node-group')
            .call(d3.drag()
                .on('start', dragStart)
                .on('drag', dragged)
                .on('end', dragEnd));

        nodeEnter.append('circle')
            .attr('class', 'node-circle')
            .attr('r', d => d.radius)
            .attr('fill', d => state.nodeColors[d.kind] || '#fff')
            .style('filter', 'url(#mm-glow)');

        nodeEnter.on('click', (e, d) => {
            e.stopPropagation();
            expandNode(d);
        });

        nodeEnter.on('dblclick', (e, d) => {
            e.stopPropagation();
            // Release pin if present, then trigger expansion.
            d.fx = null; d.fy = null;
            simulation.alpha(0.3).restart();
            expandNode(d);
        });

        const nodeAll = nodeEnter.merge(nodeSel);
        nodeAll.select('circle').attr('r', d => d.radius);

        const labelSel = gLabels.selectAll('text.node-label').data(state.nodes, d => d.id);
        labelSel.exit().remove();
        const labelEnter = labelSel.enter()
            .append('text')
            .attr('class', d => `node-label${d.kind === 'root' ? ' root' : ''}`)
            .attr('dy', d => (d.radius || 12) + 14)
            .text(d => truncate(d.name, 26));
        labelEnter.merge(labelSel)
            .attr('dy', d => (d.radius || 12) + 14)
            .text(d => truncate(d.name, 26));

        simulation.nodes(state.nodes);
        simulation.force('link').links(state.links);
        simulation.alpha(0.9).restart();

        DOM.nodeCount.textContent = `${state.nodes.length} node${state.nodes.length === 1 ? '' : 's'}`;
        DOM.edgeCount.textContent = `${state.links.length} edge${state.links.length === 1 ? '' : 's'}`;
    }

    function onTick() {
        gLinks.selectAll('line.link')
            .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
            .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
        gNodes.selectAll('g.node-group')
            .attr('transform', d => `translate(${d.x},${d.y})`);
        gLabels.selectAll('text.node-label')
            .attr('x', d => d.x).attr('y', d => d.y);
    }

    function dragStart(e, d) {
        if (!e.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
    }
    function dragged(e, d) { d.fx = e.x; d.fy = e.y; }
    function dragEnd(e) { if (!e.active) simulation.alphaTarget(0); }

    // ---------- Selection / panel ----------
    function selectNode(node) {
        gNodes.selectAll('g.node-group').classed('selected', d => d.id === node.id);
        gLinks.selectAll('line.link').classed('highlighted', d =>
            (d.source.id || d.source) === node.id || (d.target.id || d.target) === node.id);

        DOM.panel.hidden = false;
        DOM.panelType.textContent = node.kind;
        DOM.panelTitle.textContent = node.name;

        const rows = [];
        const d = node.details || {};
        if (d.disambiguation) rows.push(['note', d.disambiguation]);
        if (d.country) rows.push(['country', d.country]);
        if (d.year) rows.push(['year', d.year]);
        if (d.role) rows.push(['role', d.role]);
        if (d.length) rows.push(['length', d.length]);
        if (d.position) rows.push(['track', '#' + d.position]);
        if (d.weight) rows.push(['weight', d.weight]);

        if (node.details) {
            if (node.details.country && !d.country) rows.push(['country', node.details.country]);
            if (node.details['life-span']) {
                const ls = node.details['life-span'];
                if (ls.begin) rows.push(['began', ls.begin]);
                if (ls.end) rows.push(['ended', ls.end]);
            }
            if (node.details['first-release-date']) rows.push(['released', node.details['first-release-date']]);
        }

        if (rows.length) {
            DOM.panelBody.innerHTML = `<dl>${rows.map(([k, v]) =>
                `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl>`;
        } else {
            DOM.panelBody.innerHTML = `<em style="color:rgba(255,255,255,0.4)">Click the node in the graph to expand.</em>`;
        }

        const linkableKinds = ['artist', 'album', 'track', 'member', 'related', 'root', 'producer', 'writer', 'label'];
        if (node.mbid && linkableKinds.includes(node.kind)) {
            let entity = 'artist';
            if (node.kind === 'label') entity = 'label';
            else if (node.originalKind === 'track' || node.kind === 'track') entity = 'recording';
            else if (node.originalKind === 'album' || node.kind === 'album') entity = 'release-group';
            DOM.panelLink.href = `${MB_LINK}/${entity}/${node.mbid}`;
            DOM.panelLink.hidden = false;
        } else {
            DOM.panelLink.hidden = true;
        }
    }

    function showLoading(on, label) {
        DOM.loading.hidden = !on;
        if (label && DOM.loadingLabel) DOM.loadingLabel.textContent = label;
    }

    function linkId(ref) { return typeof ref === 'object' ? ref.id : ref; }

    // ---------- Kick off ----------
    // Run init LAST so every const/function above is initialized before use.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
