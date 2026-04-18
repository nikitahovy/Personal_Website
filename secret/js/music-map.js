/* ========================================
   MUSIC NODE MAP
   Data source: MusicBrainz WS/2 (CORS-enabled, no key)
   Rate limit: 1 req/sec for anon clients — throttled below.
   ======================================== */

(() => {
    const MB_BASE = 'https://musicbrainz.org/ws/2';
    const MB_LINK = 'https://musicbrainz.org';

    const nodeColors = {
        root: getCSS('--node-root'),
        artist: getCSS('--node-artist'),
        album: getCSS('--node-album'),
        track: getCSS('--node-track'),
        genre: getCSS('--node-genre'),
        member: getCSS('--node-member'),
        related: getCSS('--node-related'),
    };

    function getCSS(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#fff';
    }

    // ---------- MusicBrainz throttled fetch ----------
    // Queue requests and space them ~1.1s apart so we stay polite.
    const mbQueue = [];
    let mbBusy = false;
    const MB_DELAY = 1100;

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
                const res = await fetch(url, {
                    headers: { 'Accept': 'application/json' }
                });
                if (!res.ok) throw new Error(`MB ${res.status}`);
                resolve(await res.json());
            } catch (e) {
                reject(e);
            }
            await sleep(MB_DELAY);
        }
        mbBusy = false;
    }

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // ---------- Graph state ----------
    const state = {
        nodes: [],
        links: [],
        nodeById: new Map(),
        expanded: new Set(),
        searchType: 'artist',
    };

    let simulation, svg, gZoom, gLinks, gNodes, gLabels, zoom;
    let width = 0, height = 0;

    // ---------- DOM ----------
    const $ = (sel) => document.querySelector(sel);
    const searchInput = $('#search-input');
    const searchResults = $('#search-results');
    const typeBtns = document.querySelectorAll('.type-btn');
    const emptyState = $('#graph-empty');
    const loadingEl = $('#graph-loading');
    const nodePanel = $('#node-panel');
    const panelType = $('#panel-type');
    const panelTitle = $('#panel-title');
    const panelBody = $('#panel-body');
    const panelLink = $('#panel-link');
    const panelClose = $('#panel-close');
    const resetBtn = $('#reset-btn');
    const nodeCountEl = $('#node-count');
    const edgeCountEl = $('#edge-count');

    // ---------- Init ----------
    document.addEventListener('DOMContentLoaded', () => {
        initSVG();
        bindSearch();
        bindTypeToggle();
        bindPanel();
        bindReset();
        window.addEventListener('resize', onResize);
    });

    function initSVG() {
        const svgEl = $('#graph');
        const rect = svgEl.getBoundingClientRect();
        width = rect.width;
        height = rect.height;

        svg = d3.select(svgEl);
        svg.selectAll('*').remove();

        // Defs: glow filter
        const defs = svg.append('defs');
        const filter = defs.append('filter')
            .attr('id', 'glow')
            .attr('x', '-50%').attr('y', '-50%')
            .attr('width', '200%').attr('height', '200%');
        filter.append('feGaussianBlur').attr('stdDeviation', '2.5').attr('result', 'blur');
        const merge = filter.append('feMerge');
        merge.append('feMergeNode').attr('in', 'blur');
        merge.append('feMergeNode').attr('in', 'SourceGraphic');

        // Zoom + pan
        gZoom = svg.append('g').attr('class', 'zoom-layer');
        gLinks = gZoom.append('g').attr('class', 'links');
        gNodes = gZoom.append('g').attr('class', 'nodes');
        gLabels = gZoom.append('g').attr('class', 'labels');

        zoom = d3.zoom()
            .scaleExtent([0.3, 4])
            .on('zoom', (e) => gZoom.attr('transform', e.transform));
        svg.call(zoom);

        simulation = d3.forceSimulation()
            .force('link', d3.forceLink().id(d => d.id).distance(d => d.distance || 90).strength(0.6))
            .force('charge', d3.forceManyBody().strength(-320))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collide', d3.forceCollide().radius(d => (d.radius || 18) + 6))
            .on('tick', onTick);
    }

    function onResize() {
        const rect = $('#graph').getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        simulation.force('center', d3.forceCenter(width / 2, height / 2));
        simulation.alpha(0.3).restart();
    }

    // ---------- Search ----------
    function bindSearch() {
        let debounceT;
        searchInput.addEventListener('input', (e) => {
            const q = e.target.value.trim();
            clearTimeout(debounceT);
            if (!q) {
                hideResults();
                return;
            }
            debounceT = setTimeout(() => runSearch(q), 320);
        });

        // Clicks outside close dropdown
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-shell')) hideResults();
        });
    }

    function bindTypeToggle() {
        typeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                typeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                state.searchType = btn.dataset.type;
                const q = searchInput.value.trim();
                if (q) runSearch(q);
            });
        });
    }

    function bindPanel() {
        panelClose.addEventListener('click', () => nodePanel.hidden = true);
    }

    function bindReset() {
        resetBtn.addEventListener('click', () => {
            state.nodes = [];
            state.links = [];
            state.nodeById.clear();
            state.expanded.clear();
            render();
            emptyState.classList.remove('hidden');
            nodePanel.hidden = true;
        });
    }

    async function runSearch(query) {
        showResults(`<div class="result-status">Searching…</div>`);
        try {
            const type = state.searchType;
            // Wrap in quotes so multi-word queries parse as a phrase.
            const q = `"${query.replace(/"/g, '')}"`;
            const path = `/${type}/?query=${encodeURIComponent(q)}&limit=8`;
            const data = await mbFetch(path);
            const items = type === 'artist' ? (data.artists || []) : (data['release-groups'] || []);
            if (!items.length) {
                showResults(`<div class="result-empty">No results.</div>`);
                return;
            }
            const html = items.map(item => {
                if (type === 'artist') {
                    const meta = [item.country, item.disambiguation].filter(Boolean).join(' · ');
                    return `<div class="result-item" data-id="${item.id}" data-kind="artist" data-name="${esc(item.name)}">
                        <span class="result-name">${esc(item.name)}</span>
                        <span class="result-meta">${esc(meta || 'artist')}</span>
                    </div>`;
                } else {
                    const primary = item['primary-type'] || 'release';
                    const by = (item['artist-credit'] || []).map(a => a.name).join(', ');
                    return `<div class="result-item" data-id="${item.id}" data-kind="album" data-name="${esc(item.title)}" data-artist="${esc(by)}">
                        <span class="result-name">${esc(item.title)} <span style="color:rgba(255,255,255,0.4)">— ${esc(by)}</span></span>
                        <span class="result-meta">${esc(primary)}</span>
                    </div>`;
                }
            }).join('');
            showResults(html);
            searchResults.querySelectorAll('.result-item').forEach(el => {
                el.addEventListener('click', () => {
                    hideResults();
                    searchInput.value = el.dataset.name;
                    seedGraph(el.dataset);
                });
            });
        } catch (err) {
            showResults(`<div class="result-empty">Search failed: ${esc(err.message)}</div>`);
        }
    }

    function showResults(html) {
        searchResults.innerHTML = html;
        searchResults.classList.add('active');
    }

    function hideResults() {
        searchResults.classList.remove('active');
    }

    // ---------- Graph building ----------
    async function seedGraph(data) {
        state.nodes = [];
        state.links = [];
        state.nodeById.clear();
        state.expanded.clear();
        emptyState.classList.add('hidden');
        nodePanel.hidden = true;

        const rootId = data.id;
        const kind = data.kind;
        const name = data.name;

        const rootNode = addNode({
            id: rootId,
            name,
            kind: 'root',
            originalKind: kind,
            mbid: rootId,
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
        showLoading(true);

        try {
            const kind = node.originalKind || node.kind;
            if (kind === 'artist' || node.kind === 'artist' || node.kind === 'member' || node.kind === 'related') {
                await expandArtist(node);
            } else if (kind === 'album' || node.kind === 'album') {
                await expandAlbum(node);
            } else if (node.kind === 'genre') {
                // Genres don't expand further (MB tag has no followups available here).
            } else if (node.kind === 'track') {
                // Tracks are terminal.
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

        // Albums — filter to "Album" primary type, cap at 10 by date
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

        // Related artists via artist-rels
        const rels = (data.relations || []).filter(r => r['target-type'] === 'artist');
        const seenRels = new Set();
        rels.slice(0, 12).forEach(r => {
            const other = r.artist;
            if (!other || seenRels.has(other.id)) return;
            seenRels.add(other.id);
            const relKind = r.type === 'member of band' || r.type === 'member'
                ? 'member'
                : 'related';
            const relNode = addNode({
                id: other.id,
                name: other.name,
                kind: relKind,
                originalKind: 'artist',
                mbid: other.id,
                radius: 12,
                details: { role: r.type, disambiguation: other.disambiguation },
            });
            addLink(node.id, relNode.id, humanizeRel(r.type));
        });

        // Tags → genres
        (data.tags || [])
            .filter(t => t.count >= 1)
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .forEach(t => {
                const id = `genre:${t.name}`;
                const g = addNode({
                    id,
                    name: t.name,
                    kind: 'genre',
                    radius: 10,
                    details: { weight: t.count },
                });
                addLink(node.id, g.id, 'tagged');
            });
    }

    async function expandAlbum(node) {
        const rgData = await mbFetch(`/release-group/${node.mbid}?inc=artists+tags+releases`);
        node.details = rgData;

        // Artist(s)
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

        // Genre tags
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

        // Tracks: fetch the first release's recordings
        const firstRelease = (rgData.releases || [])[0];
        if (firstRelease) {
            try {
                const relData = await mbFetch(`/release/${firstRelease.id}?inc=recordings`);
                const media = relData.media || [];
                const tracks = media.flatMap(m => m.tracks || []).slice(0, 12);
                tracks.forEach(t => {
                    const tid = `track:${t.id || t.title}`;
                    const tn = addNode({
                        id: tid,
                        name: t.title,
                        kind: 'track',
                        radius: 8,
                        details: {
                            length: msToTime(t.length),
                            position: t.number,
                        },
                    });
                    addLink(node.id, tn.id, 'track');
                });
            } catch (e) {
                console.warn('tracks failed', e);
            }
        }
    }

    function humanizeRel(type) {
        if (!type) return 'related';
        const t = type.toLowerCase();
        if (t.includes('member')) return 'member';
        if (t.includes('collab')) return 'collab';
        if (t.includes('parent')) return 'parent';
        if (t.includes('subgroup')) return 'subgroup';
        if (t.includes('tribute')) return 'tribute';
        return t.length > 14 ? t.slice(0, 14) + '…' : t;
    }

    // ---------- Graph ops ----------
    function addNode(node) {
        if (state.nodeById.has(node.id)) {
            // Upgrade kind if root takes precedence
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
        // Avoid duplicate edges
        const exists = state.links.some(l =>
            (l.source === sourceId || l.source.id === sourceId) &&
            (l.target === targetId || l.target.id === targetId));
        if (exists) return;
        state.links.push({ source: sourceId, target: targetId, label });
    }

    // ---------- Render ----------
    function render() {
        // Links
        const linkSel = gLinks.selectAll('line.link').data(state.links, d => `${linkId(d.source)}->${linkId(d.target)}`);
        linkSel.exit().remove();
        const linkEnter = linkSel.enter()
            .append('line')
            .attr('class', 'link')
            .attr('stroke-linecap', 'round');
        const linkAll = linkEnter.merge(linkSel);

        // Nodes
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
            .attr('fill', d => nodeColors[d.kind] || '#fff')
            .style('filter', 'url(#glow)');

        nodeEnter.on('click', (e, d) => {
            e.stopPropagation();
            expandNode(d);
        });

        nodeEnter.on('dblclick', (e, d) => {
            d.fx = null; d.fy = null;
            simulation.alpha(0.3).restart();
        });

        const nodeAll = nodeEnter.merge(nodeSel);
        nodeAll.select('circle').attr('r', d => d.radius);

        // Labels
        const labelSel = gLabels.selectAll('text.node-label').data(state.nodes, d => d.id);
        labelSel.exit().remove();
        const labelEnter = labelSel.enter()
            .append('text')
            .attr('class', d => `node-label${d.kind === 'root' ? ' root' : ''}`)
            .attr('dy', d => (d.radius || 12) + 14)
            .text(d => truncate(d.name, 26));
        const labelAll = labelEnter.merge(labelSel);
        labelAll.attr('dy', d => (d.radius || 12) + 14);

        // Update simulation
        simulation.nodes(state.nodes);
        simulation.force('link').links(state.links);
        simulation.alpha(0.9).restart();

        // Meta counts
        nodeCountEl.textContent = `${state.nodes.length} node${state.nodes.length === 1 ? '' : 's'}`;
        edgeCountEl.textContent = `${state.links.length} edge${state.links.length === 1 ? '' : 's'}`;
    }

    function onTick() {
        gLinks.selectAll('line.link')
            .attr('x1', d => d.source.x)
            .attr('y1', d => d.source.y)
            .attr('x2', d => d.target.x)
            .attr('y2', d => d.target.y);
        gNodes.selectAll('g.node-group')
            .attr('transform', d => `translate(${d.x},${d.y})`);
        gLabels.selectAll('text.node-label')
            .attr('x', d => d.x)
            .attr('y', d => d.y);
    }

    function dragStart(e, d) {
        if (!e.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
    }
    function dragged(e, d) { d.fx = e.x; d.fy = e.y; }
    function dragEnd(e, d) {
        if (!e.active) simulation.alphaTarget(0);
        // Keep pinned until dblclick releases
    }

    // ---------- Node selection / panel ----------
    function selectNode(node) {
        gNodes.selectAll('g.node-group').classed('selected', d => d.id === node.id);
        gLinks.selectAll('line.link').classed('highlighted', d =>
            (d.source.id || d.source) === node.id || (d.target.id || d.target) === node.id);

        nodePanel.hidden = false;
        panelType.textContent = node.kind;
        panelTitle.textContent = node.name;

        const rows = [];
        const d = node.details || {};
        if (d.disambiguation) rows.push(['note', d.disambiguation]);
        if (d.country) rows.push(['country', d.country]);
        if (d.year) rows.push(['year', d.year]);
        if (d.role) rows.push(['role', d.role]);
        if (d.length) rows.push(['length', d.length]);
        if (d.position) rows.push(['track', '#' + d.position]);
        if (d.weight) rows.push(['weight', d.weight]);

        // From fetched MB details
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
            panelBody.innerHTML = `<dl>${rows.map(([k, v]) =>
                `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl>`;
        } else {
            panelBody.innerHTML = `<em style="color:rgba(255,255,255,0.4)">Click to expand in graph.</em>`;
        }

        if (node.mbid && (node.kind === 'artist' || node.kind === 'album' || node.kind === 'member' || node.kind === 'related' || node.kind === 'root')) {
            const entity = node.originalKind === 'album' || node.kind === 'album' ? 'release-group' : 'artist';
            panelLink.href = `${MB_LINK}/${entity}/${node.mbid}`;
            panelLink.hidden = false;
        } else {
            panelLink.hidden = true;
        }
    }

    function showLoading(on) {
        loadingEl.hidden = !on;
    }

    // ---------- Helpers ----------
    function linkId(ref) {
        return typeof ref === 'object' ? ref.id : ref;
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
})();
