import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'acorn';
import { chromium } from 'playwright';

function resolveChromiumPath() {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        || process.env.CHROME_BIN
        || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'].find(existsSync)
        || undefined;
}

function buildBookmarkHarnessBundle() {
    const source = readFileSync(new URL('../LDStatusPro.user.js', import.meta.url), 'utf8');
    const ast = parse(source, { ecmaVersion: 'latest' });
    const declarations = new Map();
    const classes = new Map();
    function walk(node, visit) {
        visit(node);
        for (const value of Object.values(node)) {
            if (Array.isArray(value)) value.forEach(child => child?.type && walk(child, visit));
            else if (value?.type) walk(value, visit);
        }
    }
    walk(ast, node => {
        if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier') declarations.set(node.id.name, node);
        if (node.type === 'ClassDeclaration' && node.id?.name) classes.set(node.id.name, node);
    });
    const code = node => source.slice(node.start, node.end);
    const declNames = ['SITE_CONFIGS', 'CURRENT_SITE', 'CONFIG', 'Logger', 'SafeDom', 'I18n', 'Utils', 'UI', 'LDSPDialog', 'Screen', 'Styles'];
    const classNames = ['ActivityManager', 'Renderer', 'Panel'];
    return `
        const GM_info = { script: { version: ${JSON.stringify(source.match(/@version\s+(\S+)/)[1])} } };
        const __bookmarkStore = new Map();
        window.__bookmarkStore = __bookmarkStore;
        const GM_getValue = (key, fallback) => __bookmarkStore.has(key) ? __bookmarkStore.get(key) : fallback;
        const GM_setValue = (key, value) => { __bookmarkStore.set(key, value); };
        ${declNames.map(name => `const ${code(declarations.get(name))};`).join('\n')}
        ${classNames.map(name => code(classes.get(name))).join('\n')}
        function createBookmarkHarness(locale = 'zh-CN') {
            I18n.setLocale(locale);
            document.body.innerHTML = '';
            const panelEl = document.createElement('div');
            panelEl.id = 'ldsp-panel';
            panelEl.className = 'light';
            const bodyEl = document.createElement('div');
            bodyEl.className = 'ldsp-body';
            const activityEl = document.createElement('div');
            activityEl.id = 'ldsp-activity';
            const contentEl = document.createElement('div');
            contentEl.className = 'ldsp-activity-content';
            activityEl.appendChild(contentEl);
            bodyEl.appendChild(activityEl);
            panelEl.appendChild(bodyEl);
            document.body.appendChild(panelEl);
            const h = Object.create(Panel.prototype);
            h.el = panelEl;
            h.$ = { activity: activityEl, panelBody: bodyEl };
            h.storage = { getUser: () => 'alice' };
            h.renderer = new Renderer(h);
            h.activitySubTab = 'bookmarks';
            h.activityMgr = new ActivityManager({ fetchJson: async () => ({}) });
            h.activityMgr._getCategoryMap = async () => ({});
            h._activityRestoringScroll = false;
            return h;
        }
        window.createBookmarkHarness = createBookmarkHarness;
        window.ActivityManager = ActivityManager;
        window.I18n = I18n;
        window.Styles = Styles;
        window.Screen = Screen;
    `;
}

test('bookmark folders: migration, CRUD, search API and the shelf flow', async t => {
    const browser = await chromium.launch({
        executablePath: resolveChromiumPath(),
        args: ['--no-sandbox']
    });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(3000);
    await page.route('**/*', route => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html><head></head><body></body></html>'
    }));
    await page.goto('https://linux.do/');
    await page.unroute('**/*');
    await page.route('**/*', route => route.abort());
    await page.evaluate(buildBookmarkHarnessBundle());
    await page.evaluate(() => {
        window.__makeBookmarkSyncOauth = function(initial = {}) {
            const server = {
                revision: initial.revision || 0,
                state: initial.state || null,
                updatedAt: initial.updatedAt || 0
            };
            const calls = [];
            const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
            const oauth = {
                isLoggedIn: () => true,
                api: async (endpoint, options = {}) => {
                    const method = (options.method || 'GET').toUpperCase();
                    calls.push({ method, expectedRevision: options.body?.expectedRevision });
                    if (endpoint !== '/api/bookmarks/sync') throw new Error('unexpected endpoint');
                    if (method === 'GET') {
                        return { success: true, data: { revision: server.revision, state: clone(server.state), updatedAt: server.updatedAt } };
                    }
                    if (method === 'PUT') {
                        if (options.body?.expectedRevision !== server.revision) {
                            const err = new Error('BOOKMARK_SYNC_CONFLICT');
                            err.status = 409;
                            err.code = 'BOOKMARK_SYNC_CONFLICT';
                            err.details = { revision: server.revision, state: clone(server.state), updatedAt: server.updatedAt };
                            throw err;
                        }
                        server.revision += 1;
                        server.state = clone(options.body.state);
                        server.updatedAt = Date.now();
                        return { success: true, data: { revision: server.revision, updatedAt: server.updatedAt } };
                    }
                    throw new Error('unexpected method');
                }
            };
            return { server, calls, oauth };
        };
    });

    await t.test('v1 groups migrate to stable folder ids and an empty group survives', async () => {
        const report = await page.evaluate(() => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const key = h._getBookmarkFoldersKey('alice');
            window.__bookmarkStore.set(key, {
                version: 1,
                groups: ['beta', 'alpha', 'empty'],
                items: { b1: 'alpha', b2: 'alpha', b3: 'beta', b4: '' }
            });
            const data = h._getBookmarkFolders('alice');
            const saved = window.__bookmarkStore.get(key);
            const namesById = Object.fromEntries(data.folders.map(f => [f.id, f.name]));
            return {
                names: data.folders.map(f => f.name),
                itemFolders: Object.fromEntries(Object.entries(data.items).map(([id, fid]) => [id, namesById[fid]])),
                counts: h._getBookmarkFolderCounts(data),
                savedVersion: saved.version,
                savedFolders: saved.folders.length,
                savedItems: Object.keys(saved.items).sort()
            };
        });
        assert.deepEqual(report.names, ['beta', 'alpha', 'empty']);
        assert.deepEqual(report.itemFolders, { b1: 'alpha', b2: 'alpha', b3: 'beta' });
        assert.equal(report.savedVersion, 3);
        assert.equal(report.savedFolders, 3);
        assert.deepEqual(report.savedItems, ['b1', 'b2', 'b3']);
        assert.ok(Object.values(report.counts).includes(2));
    });

    await t.test('folder create/rename/delete and move/undo keep bookmark data intact', async () => {
        const report = await page.evaluate(() => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', createdAt: 1 }, { id: 'f2', name: 'Beta', createdAt: 2 }],
                items: { b1: 'f1', b2: 'f1' }
            });
            const created = h._createBookmarkFolder('Tutorial');
            const duplicate = h._createBookmarkFolder('tutorial');
            const renamed = h._renameBookmarkFolder('f1', 'Alpha 2');
            const renameDuplicate = h._renameBookmarkFolder('f1', 'Beta');
            const changes = h._setBookmarkFolderMembership(['b1'], 'f2');
            const afterMove = h._getBookmarkFolders('alice');
            h._undoBookmarkFolderChanges(changes);
            const afterUndo = h._getBookmarkFolders('alice');
            h._setBookmarkFolderMembership(['b2'], 'f2');
            const affected = h._deleteBookmarkFolder('f2');
            const afterDelete = h._getBookmarkFolders('alice');
            return {
                created, duplicate, renamed, renameDuplicate,
                moveTarget: afterMove.items.b1,
                undoSource: afterUndo.items.b1,
                affected,
                remainingFolders: afterDelete.folders.map(f => f.name),
                remainingItems: afterDelete.items
            };
        });
        assert.equal(report.created.ok, true);
        assert.equal(report.created.name, 'Tutorial');
        assert.equal(report.duplicate.ok, false);
        assert.equal(report.duplicate.reason, 'duplicate');
        assert.equal(report.renamed.ok, true);
        assert.equal(report.renameDuplicate.reason, 'duplicate');
        assert.equal(report.moveTarget, 'f2');
        assert.equal(report.undoSource, 'f1');
        assert.equal(report.affected, 1);
        assert.deepEqual(report.remainingFolders, ['Alpha 2', 'Tutorial']);
        assert.deepEqual(report.remainingItems, { b1: 'f1' });
    });

    await t.test('bookmark search sends q, pagination keeps it and count comes from summary', async () => {
        const report = await page.evaluate(async () => {
            const requests = [];
            const am = new ActivityManager({
                fetchJson: async url => {
                    requests.push(url);
                    if (url.includes('/summary.json')) return { user_summary: { bookmark_count: 7 } };
                    if (url.includes('q=zzzzzz')) return { bookmarks: [] };
                    return { user_bookmark_list: { bookmarks: [{ id: 101, title: 'Nginx' }], more_bookmarks_url: '/u/alice/bookmarks.json?page=2' } };
                }
            });
            am._getCategoryMap = async () => ({});
            const first = await am.getBookmarks(1, 'alice', 'nginx 教程');
            const count = await am.getBookmarkCount('alice');
            const cachedAgain = await am.getBookmarks(1, 'alice', 'nginx 教程');
            const plain = await am.getBookmarks(0, 'alice');
            const empty = await am.getBookmarks(0, 'alice', 'zzzzzz');
            return { requests, count, page: first.page, hasMore: first.hasMore, cached: cachedAgain.bookmarks.length, plainPage: plain.page, emptyCount: empty.bookmarks.length, emptyHasMore: empty.hasMore };
        });
        assert.match(report.requests[0], /\/bookmarks\.json\?page=1&q=nginx%20%E6%95%99%E7%A8%8B$/);
        assert.match(report.requests[1], /\/summary\.json$/);
        assert.match(report.requests[2], /\/bookmarks\.json\?page=0$/);
        assert.equal(report.count, 7);
        assert.equal(report.page, 1);
        assert.equal(report.hasMore, true);
        assert.equal(report.cached, 1);
        assert.equal(report.plainPage, 0);
        assert.equal(report.emptyCount, 0);
        assert.equal(report.emptyHasMore, false);
    });

    await t.test('unfiled first load requests one 20-item page and appends on demand', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const all = Array.from({ length: 60 }, (_, i) => ({
                id: 'b' + (i + 1),
                title: 'Bookmark ' + (i + 1),
                excerpt: 'excerpt',
                created_at: '2026-12-01T00:00:00Z',
                bumped_at: '2026-12-02T00:00:00Z',
                tags: []
            }));
            const requests = [];
            h.activityMgr.getBookmarkCount = async () => all.length;
            h.activityMgr.getBookmarks = async (pageNo, username, query) => {
                requests.push({ pageNo, query });
                return {
                    bookmarks: all.slice(pageNo * 20, pageNo * 20 + 20),
                    hasMore: pageNo < 2,
                    page: pageNo
                };
            };
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({ view: 'list', folderId: 'unassigned' }));
            const c = h._getBookmarkContentContainer();
            await h._loadBookmarks(c);
            const afterFirst = {
                requests: requests.map(r => r.pageNo),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent,
                loadmore: !!c.querySelector('.ldsp-bm-loadmore'),
                hint: c.querySelector('.ldsp-bm-scrollhint')?.textContent,
                page: h.activityMgr.getPageState('bookmarks').page,
                all: h.activityMgr.getPageState('bookmarks').allItems.length
            };
            await h._loadMoreBookmarks(c);
            const afterSecond = {
                requests: requests.map(r => r.pageNo),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent
            };
            await h._loadMoreBookmarks(c);
            const afterThird = {
                requests: requests.map(r => r.pageNo),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent,
                loadmore: !!c.querySelector('.ldsp-bm-loadmore'),
                hint: !!c.querySelector('.ldsp-bm-scrollhint')
            };
            return { afterFirst, afterSecond, afterThird };
        });
        assert.deepEqual(report.afterFirst.requests, [0]);
        assert.equal(report.afterFirst.cards, 20);
        assert.equal(report.afterFirst.footer, '已显示 20 / 60 条');
        assert.equal(report.afterFirst.loadmore, true);
        assert.match(report.afterFirst.hint, /向下滚动/);
        assert.equal(report.afterFirst.page, 1);
        assert.equal(report.afterFirst.all, 20);
        assert.deepEqual(report.afterSecond.requests, [0, 1]);
        assert.equal(report.afterSecond.cards, 40);
        assert.equal(report.afterSecond.footer, '已显示 40 / 60 条');
        assert.deepEqual(report.afterThird.requests, [0, 1, 2]);
        assert.equal(report.afterThird.cards, 60);
        assert.equal(report.afterThird.footer, '已显示 60 / 60 条');
        assert.equal(report.afterThird.loadmore, false);
        assert.equal(report.afterThird.hint, false);
    });

    await t.test('filtered folder scans up to three source pages per load and stops at its local count', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const all = Array.from({ length: 120 }, (_, i) => ({
                id: 'b' + (i + 1),
                title: 'Bookmark ' + (i + 1),
                excerpt: 'excerpt',
                created_at: '2026-12-01T00:00:00Z',
                bumped_at: '2026-12-02T00:00:00Z',
                tags: []
            }));
            h._saveBookmarkFolders('alice', {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', createdAt: 1 }],
                items: { b65: 'f1', b70: 'f1', b95: 'f1' }
            });
            const requests = [];
            h.activityMgr.getBookmarkCount = async () => all.length;
            h.activityMgr.getBookmarks = async pageNo => {
                requests.push(pageNo);
                return {
                    bookmarks: all.slice(pageNo * 20, pageNo * 20 + 20),
                    hasMore: pageNo < 5,
                    page: pageNo
                };
            };
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({ view: 'list', folderId: 'f1' }));
            const c = h._getBookmarkContentContainer();
            await h._loadBookmarks(c);
            const pending = {
                requests: requests.slice(),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                pending: !!c.querySelector('.ldsp-bm-pending'),
                pendingText: c.querySelector('.ldsp-bm-pending .ldsp-bm-empty-text')?.textContent,
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent,
                loadmore: !!c.querySelector('.ldsp-bm-loadmore')
            };
            await h._loadMoreBookmarks(c);
            const partial = {
                requests: requests.slice(),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                pending: !!c.querySelector('.ldsp-bm-pending'),
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent,
                loadmore: !!c.querySelector('.ldsp-bm-loadmore')
            };
            await h._loadMoreBookmarks(c);
            const state = h.activityMgr.getPageState('bookmarks');
            const complete = {
                requests: requests.slice(),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                footer: c.querySelector('.ldsp-bm-endnote')?.textContent,
                loadmore: !!c.querySelector('.ldsp-bm-loadmore'),
                derivedHasMore: h._hasMoreBookmarkItems(state, h._getBookmarkFolders(), 3),
                serverHasMore: state.hasMore
            };
            return { pending, partial, complete };
        });
        assert.deepEqual(report.pending.requests, [0, 1, 2]);
        assert.equal(report.pending.cards, 0);
        assert.equal(report.pending.pending, true);
        assert.match(report.pending.pendingText, /60/);
        assert.equal(report.pending.footer, '已显示 0 / 3 条');
        assert.equal(report.pending.loadmore, true);
        assert.deepEqual(report.partial.requests, [0, 1, 2, 3]);
        assert.equal(report.partial.cards, 2);
        assert.equal(report.partial.pending, false);
        assert.equal(report.partial.footer, '已显示 2 / 3 条');
        assert.equal(report.partial.loadmore, true);
        assert.deepEqual(report.complete.requests, [0, 1, 2, 3, 4]);
        assert.equal(report.complete.cards, 3);
        assert.equal(report.complete.footer, '已显示 3 / 3 条');
        assert.equal(report.complete.loadmore, false);
        assert.equal(report.complete.derivedHasMore, false);
        assert.equal(report.complete.serverHasMore, true);
    });

    await t.test('search results keep q across pages and show a partial count', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const all = Array.from({ length: 25 }, (_, i) => ({
                id: 'b' + (i + 1),
                title: 'Nginx ' + (i + 1),
                excerpt: 'excerpt',
                created_at: '2026-12-01T00:00:00Z',
                bumped_at: '2026-12-02T00:00:00Z',
                tags: []
            }));
            const requests = [];
            h.activityMgr.getBookmarkCount = async () => 378;
            h.activityMgr.getBookmarks = async (pageNo, username, query) => {
                requests.push({ pageNo, query });
                return {
                    bookmarks: all.slice(pageNo * 20, pageNo * 20 + 20),
                    hasMore: pageNo < 1,
                    page: pageNo
                };
            };
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({
                view: 'list', search: 'nginx', searchDraft: 'nginx'
            }));
            const c = h._getBookmarkContentContainer();
            await h._loadBookmarks(c);
            const first = {
                requests: requests.slice(),
                cards: c.querySelectorAll('.ldsp-bm-item').length,
                count: c.querySelector('.ldsp-bm-searchbanner-meta span')?.textContent,
                banner: c.querySelector('.ldsp-bm-searchbanner')?.textContent.replace(/\s+/g, ' ').trim()
            };
            await h._loadMoreBookmarks(c);
            return {
                first,
                after: {
                    requests: requests.slice(),
                    cards: c.querySelectorAll('.ldsp-bm-item').length,
                    count: c.querySelector('.ldsp-bm-searchbanner-meta span')?.textContent,
                    loadmore: !!c.querySelector('.ldsp-bm-loadmore')
                }
            };
        });
        assert.deepEqual(report.first.requests, [{ pageNo: 0, query: 'nginx' }]);
        assert.equal(report.first.cards, 20);
        assert.equal(report.first.count, '20+ 条');
        assert.match(report.first.banner, /20\+ 条/);
        assert.deepEqual(report.after.requests, [
            { pageNo: 0, query: 'nginx' },
            { pageNo: 1, query: 'nginx' }
        ]);
        assert.equal(report.after.cards, 25);
        assert.equal(report.after.count, '25 条');
        assert.equal(report.after.loadmore, false);
    });

    await t.test('export fetches remaining pages only when the user asks to export', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const all = Array.from({ length: 45 }, (_, i) => ({
                id: 'b' + (i + 1),
                title: 'Bookmark ' + (i + 1),
                excerpt: 'excerpt',
                created_at: '2026-12-01T00:00:00Z',
                bumped_at: '2026-12-02T00:00:00Z',
                tags: []
            }));
            const requests = [];
            h.activityMgr.getBookmarkCount = async () => all.length;
            h.activityMgr.getBookmarks = async pageNo => {
                requests.push(pageNo);
                return {
                    bookmarks: all.slice(pageNo * 20, pageNo * 20 + 20),
                    hasMore: pageNo < 2,
                    page: pageNo
                };
            };
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({ view: 'list', folderId: 'all' }));
            const c = h._getBookmarkContentContainer();
            await h._loadBookmarks(c);
            const before = { requests: requests.slice(), cards: c.querySelectorAll('.ldsp-bm-item').length };
            let exported = null;
            h._exportBookmarks = (items, format) => {
                exported = { count: items.length, format };
            };
            await h._exportBookmarkFolder('json');
            return { before, requests: requests.slice(), exported };
        });
        assert.deepEqual(report.before.requests, [0]);
        assert.equal(report.before.cards, 20);
        assert.deepEqual(report.requests, [0, 1, 2]);
        assert.deepEqual(report.exported, { count: 45, format: 'json' });
    });

    await t.test('bookmark workspace: rail switch, move to another folder, undo, create-and-move in the sheet', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', createdAt: 1 }, { id: 'f2', name: 'Beta', createdAt: 2 }],
                items: { b1: 'f1', b2: 'f1', b3: 'f1' }
            });
            const items = [
                { id: 'b1', title: 'One', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] },
                { id: 'b2', title: 'Two', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] },
                { id: 'b3', title: 'Three', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] },
                { id: 'b4', title: 'Unfiled', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] }
            ];
            h.activityMgr.getBookmarkCount = async () => items.length;
            h.activityMgr.getBookmarks = async page => ({ bookmarks: items, hasMore: false, page });
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({}));
            const container = h._getBookmarkContentContainer();
            await h._loadBookmarks(container);
            const workspace = {
                folderRows: container.querySelectorAll('.ldsp-bm-rail-folder').length,
                total: container.querySelector('.ldsp-bm-rail-all .ldsp-bm-rail-count')?.textContent,
                cards: container.querySelectorAll('.ldsp-bm-item').length,
                text: container.textContent.includes('Alpha')
            };
            await h._handleBookmarkAction(container.querySelector('.ldsp-bm-rail-folder[data-bm-folder="f1"]'));
            const list = {
                cards: container.querySelectorAll('.ldsp-bm-item').length,
                title: container.querySelector('.ldsp-bm-sr-only')?.textContent.trim(),
                active: container.querySelector('.ldsp-bm-rail-folder.is-active')?.dataset.bmFolder
            };
            await h._handleBookmarkAction(container.querySelector('.ldsp-bm-item [data-bm-act="move-one"]'));
            const sheetOpened = !!document.querySelector('.ldsp-bm-overlay .ldsp-bm-sheet');
            await h._handleBookmarkAction(document.querySelector('.ldsp-bm-overlay [data-bm-folder="f2"]'));
            const afterMove = {
                target: h._getBookmarkFolders('alice').items.b1,
                cards: container.querySelectorAll('.ldsp-bm-item').length,
                undo: !!document.querySelector('.ldsp-bm-toast-undo')
            };
            document.querySelector('.ldsp-bm-toast-undo').click();
            await new Promise(resolve => setTimeout(resolve, 20));
            const afterUndo = {
                source: h._getBookmarkFolders('alice').items.b1,
                cards: container.querySelectorAll('.ldsp-bm-item').length
            };

            await h._handleBookmarkAction(container.querySelector('.ldsp-bm-item [data-bm-act="move-one"]'));
            await h._handleBookmarkAction(document.querySelector('[data-bm-act="sheet-new-folder"]'));
            const input = document.querySelector('.ldsp-bm-newfolder-input');
            input.value = 'Gamma';
            await h._handleBookmarkAction(document.querySelector('[data-bm-act="sheet-create-folder"]'));
            const foldersAfterCreate = h._getBookmarkFolders('alice');
            const gamma = foldersAfterCreate.folders.find(f => f.name === 'Gamma');
            const createdAndMoved = { gamma: !!gamma, placed: gamma ? foldersAfterCreate.items.b1 === gamma.id : false };
            return { workspace, list, sheetOpened, afterMove, afterUndo, createdAndMoved };
        });
        assert.deepEqual(report.workspace, { folderRows: 2, total: '4', cards: 4, text: true });
        assert.equal(report.list.cards, 3);
        assert.match(report.list.title, /Alpha/);
        assert.equal(report.list.active, 'f1');
        assert.equal(report.sheetOpened, true);
        assert.equal(report.afterMove.target, 'f2');
        assert.equal(report.afterMove.cards, 2);
        assert.equal(report.afterMove.undo, true);
        assert.equal(report.afterUndo.source, 'f1');
        assert.equal(report.afterUndo.cards, 3);
        assert.equal(report.createdAndMoved.gamma, true);
        assert.equal(report.createdAndMoved.placed, true);
    });

    await t.test('deleting the current folder confirms first and never removes forum bookmarks', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', createdAt: 1 }],
                items: { b1: 'f1' }
            });
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({
                view: 'list', folderId: 'f1', allItems: [{ id: 'b1', title: 'One' }], totalCount: 1, hasMore: false
            }));
            let confirms = 0;
            let deletedOnForum = 0;
            h._confirmBookmarkAction = async message => { confirms++; return message.includes('Alpha'); };
            h.activityMgr.deleteBookmark = async () => { deletedOnForum++; };
            await h._confirmDeleteBookmarkFolder();
            const state = h.activityMgr.getPageState('bookmarks');
            const data = h._getBookmarkFolders('alice');
            return {
                confirms,
                deletedOnForum,
                folders: data.folders.map(f => f.name),
                items: data.items,
                view: state.view,
                folderId: state.folderId,
                htmlHasWorkspace: h._getBookmarkContentContainer().querySelector('.ldsp-bm-workspace') !== null
            };
        });
        assert.equal(report.confirms, 1);
        assert.equal(report.deletedOnForum, 0);
        assert.deepEqual(report.folders, []);
        assert.deepEqual(report.items, {});
        assert.equal(report.view, 'list');
        assert.equal(report.folderId, 'all');
        assert.equal(report.htmlHasWorkspace, true);
    });

    await t.test('English overview and list leave no CJK copy and the select bar follows state', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('en-US');
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', tone: 'blue', count: 1 }],
                items: { b1: 'f1' }
            });
            h.activityMgr.getBookmarkCount = async () => 2;
            const items = [
                { id: 'b1', title: 'One', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] },
                { id: 'b2', title: 'Two', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] }
            ];
            h.activityMgr.getBookmarks = async page => ({ bookmarks: items, hasMore: false, page });
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({}));
            const container = h._getBookmarkContentContainer();
            await h._loadBookmarks(container);
            const overviewHtml = container.innerHTML;
            await h._handleBookmarkAction(container.querySelector('.ldsp-bm-rail-folder[data-bm-folder="f1"]'));
            await h._handleBookmarkAction(container.querySelector('[data-bm-act="toggle-select"]'));
            await h._handleBookmarkAction(container.querySelector('[data-bm-act="toggle-item"]'));
            const listHtml = container.innerHTML;
            const cjk = new RegExp('[\\u3400-\\u9FFF]');
            return {
                overviewHasCjk: cjk.test(overviewHtml),
                listHasCjk: cjk.test(listHtml),
                selectBar: !!container.querySelector('.ldsp-bm-selectbar'),
                selectedText: container.querySelector('.ldsp-bm-selcount')?.textContent.trim(),
                hasMove: !!container.querySelector('.ldsp-bm-selprimary')
            };
        });
        assert.equal(report.overviewHasCjk, false);
        assert.equal(report.listHasCjk, false);
        assert.equal(report.selectBar, true);
        assert.match(report.selectedText, /Selected 1/);
        assert.equal(report.hasMove, true);
    });

    await t.test('bookmark folder sync uploads local structure and tombstones deletions across devices', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const mock = window.__makeBookmarkSyncOauth();
            h.oauth = mock.oauth;
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), {
                version: 2,
                folders: [{ id: 'f1', name: 'Alpha', createdAt: 1 }],
                items: { b1: 'f1' }
            });

            const firstOk = await h._syncBookmarkFolders({ force: true });
            const afterFirst = {
                revision: mock.server.revision,
                folders: mock.server.state?.folders.map(folder => folder.name),
                items: mock.server.state?.items,
                syncState: h._getBookmarkSyncState(),
                meta: h._getBookmarkSyncMeta('alice')
            };

            window.__bookmarkStore.clear();
            const h2 = window.createBookmarkHarness('zh-CN');
            h2.oauth = mock.oauth;
            const secondOk = await h2._syncBookmarkFolders({ force: true });
            const h2data = h2._getBookmarkFolders('alice');
            const afterSecond = {
                folders: h2data.folders.map(folder => folder.name),
                items: h2data.items,
                version: h2data.version
            };

            await new Promise(resolve => setTimeout(resolve, 5));
            const renamed = h2._renameBookmarkFolder('f1', 'Alpha 2');
            clearTimeout(h2._bookmarkSyncTimer);
            const renameOk = await h2._syncBookmarkFolders({ force: true });
            const serverAfterRename = JSON.parse(JSON.stringify(mock.server.state));
            const staleLocal = JSON.parse(JSON.stringify(window.__bookmarkStore.get(h2._getBookmarkFoldersKey('alice'))));

            await new Promise(resolve => setTimeout(resolve, 5));
            const removed = h2._deleteBookmarkFolder('f1');
            clearTimeout(h2._bookmarkSyncTimer);
            const deleteOk = await h2._syncBookmarkFolders({ force: true });
            const serverAfterDelete = JSON.parse(JSON.stringify(mock.server.state));

            window.__bookmarkStore.clear();
            const h3 = window.createBookmarkHarness('zh-CN');
            h3.oauth = mock.oauth;
            window.__bookmarkStore.set(h3._getBookmarkFoldersKey('alice'), staleLocal);
            const staleOk = await h3._syncBookmarkFolders({ force: true });
            const staleData = h3._getBookmarkFolders('alice');
            return {
                firstOk, afterFirst, secondOk, afterSecond,
                renamed, renameOk, removed, deleteOk,
                serverAfterRename, serverAfterDelete,
                staleOk, staleFolders: staleData.folders.length, staleItems: staleData.items,
                serverFolders: mock.server.state.folders.length
            };
        });
        assert.equal(report.firstOk, true);
        assert.equal(report.afterFirst.revision, 1);
        assert.deepEqual(report.afterFirst.folders, ['Alpha']);
        assert.deepEqual(report.afterFirst.items, { b1: 'f1' });
        assert.equal(report.afterFirst.syncState, 'synced');
        assert.equal(report.afterFirst.meta.revision, 1);
        assert.equal(report.secondOk, true);
        assert.deepEqual(report.afterSecond.folders, ['Alpha']);
        assert.deepEqual(report.afterSecond.items, { b1: 'f1' });
        assert.equal(report.afterSecond.version, 3);
        assert.equal(report.renamed.ok, true);
        assert.equal(report.renameOk, true);
        assert.equal(report.serverAfterRename.folders[0].name, 'Alpha 2');
        assert.equal(report.removed, 1);
        assert.equal(report.deleteOk, true);
        assert.equal(report.serverAfterDelete.folders.length, 0);
        assert.deepEqual(report.serverAfterDelete.items, {});
        assert.ok(report.serverAfterDelete.deletedFolders.f1 > 0);
        assert.ok(report.serverAfterDelete.deletedItems.b1 > 0);
        assert.equal(report.staleOk, true);
        assert.equal(report.staleFolders, 0);
        assert.deepEqual(report.staleItems, {});
        assert.equal(report.serverFolders, 0);
    });

    await t.test('bookmark folder sync retries a revision conflict and merges the newer remote state', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            const h = window.createBookmarkHarness('zh-CN');
            const clone = value => JSON.parse(JSON.stringify(value));
            const remote1 = {
                version: 3,
                folders: [
                    { id: 'f1', name: 'Alpha', createdAt: 1, updatedAt: 10 },
                    { id: 'f2', name: 'Remote', createdAt: 2, updatedAt: 10 }
                ],
                items: { b1: 'f1', b2: 'f2' },
                deletedFolders: {},
                itemUpdatedAt: { b1: 10, b2: 20 },
                deletedItems: {},
                updatedAt: 20
            };
            const remote2 = {
                version: 3,
                folders: [
                    { id: 'f1', name: 'Remote Rename', createdAt: 1, updatedAt: 25 },
                    { id: 'f2', name: 'Remote', createdAt: 2, updatedAt: 10 },
                    { id: 'f4', name: 'New Remote', createdAt: 4, updatedAt: 25 }
                ],
                items: { b1: 'f1', b2: 'f2', b4: 'f4' },
                deletedFolders: {},
                itemUpdatedAt: { b1: 25, b2: 20, b4: 25 },
                deletedItems: {},
                updatedAt: 25
            };
            const local = {
                version: 3,
                folders: [
                    { id: 'f1', name: 'Alpha', createdAt: 1, updatedAt: 10 },
                    { id: 'f3', name: 'Local', createdAt: 3, updatedAt: 30 }
                ],
                items: { b1: 'f1', b3: 'f3' },
                deletedFolders: {},
                itemUpdatedAt: { b1: 10, b3: 30 },
                deletedItems: {},
                updatedAt: 30
            };
            window.__bookmarkStore.set(h._getBookmarkFoldersKey('alice'), local);
            let server = { revision: 1, state: remote1, updatedAt: 20 };
            const calls = [];
            h.oauth = {
                isLoggedIn: () => true,
                api: async (endpoint, options = {}) => {
                    const method = (options.method || 'GET').toUpperCase();
                    calls.push(method + ':' + String(options.body?.expectedRevision));
                    if (method === 'GET') {
                        return { success: true, data: { revision: server.revision, state: clone(server.state), updatedAt: server.updatedAt } };
                    }
                    if (method === 'PUT' && options.body?.expectedRevision === 1) {
                        server = { revision: 2, state: remote2, updatedAt: 25 };
                        const err = new Error('BOOKMARK_SYNC_CONFLICT');
                        err.status = 409;
                        err.code = 'BOOKMARK_SYNC_CONFLICT';
                        err.details = { revision: 2, state: clone(remote2), updatedAt: 25 };
                        throw err;
                    }
                    if (method === 'PUT' && options.body?.expectedRevision === 2) {
                        server = { revision: 3, state: clone(options.body.state), updatedAt: 30 };
                        return { success: true, data: { revision: 3, updatedAt: 30 } };
                    }
                    throw new Error('unexpected sync call');
                }
            };
            const ok = await h._syncBookmarkFolders({ force: true });
            const data = h._getBookmarkFolders('alice');
            return {
                ok,
                calls,
                revision: h._getBookmarkSyncMeta('alice')?.revision,
                folders: data.folders.map(folder => folder.name),
                items: data.items,
                serverRevision: server.revision,
                serverFolders: server.state.folders.map(folder => folder.name),
                error: h._bookmarkSyncError
            };
        });
        assert.equal(report.ok, true);
        assert.deepEqual(report.calls, ['GET:undefined', 'PUT:1', 'PUT:2']);
        assert.equal(report.revision, 3);
        assert.deepEqual(report.folders, ['Remote Rename', 'Remote', 'Local', 'New Remote']);
        assert.deepEqual(report.items, { b1: 'f1', b2: 'f2', b3: 'f3', b4: 'f4' });
        assert.equal(report.serverRevision, 3);
        assert.deepEqual(report.serverFolders, ['Remote Rename', 'Remote', 'Local', 'New Remote']);
        assert.equal(report.error, false);
    });

    await t.test('search input stays vertically centered when forum input styles add margin and padding', async () => {
        const report = await page.evaluate(async () => {
            window.__bookmarkStore.clear();
            Styles.inject();
            const h = window.createBookmarkHarness('zh-CN');
            const style = document.createElement('style');
            style.id = 'qa-forum-input-style';
            style.textContent = 'input[type="search"]{margin:0 0 9px;padding:6.25px 8.125px;appearance:none;}';
            document.head.appendChild(style);
            h.activityMgr.getBookmarkCount = async () => 1;
            h.activityMgr.getBookmarks = async page => ({
                bookmarks: [{ id: 'b1', title: 'One', created_at: '2026-12-01T00:00:00Z', bumped_at: '2026-12-02T00:00:00Z', excerpt: '', tags: [] }],
                hasMore: false,
                page
            });
            h.activityMgr.setPageState('bookmarks', h._normalizeBookmarkState({}));
            const container = h._getBookmarkContentContainer();
            await h._loadBookmarks(container);
            const box = container.querySelector('.ldsp-bm-search').getBoundingClientRect();
            const input = container.querySelector('.ldsp-bm-search-input').getBoundingClientRect();
            const computed = getComputedStyle(container.querySelector('.ldsp-bm-search-input'));
            style.remove();
            return {
                topGap: input.top - box.top,
                bottomGap: box.bottom - input.bottom,
                marginBottom: computed.marginBottom,
                paddingTop: computed.paddingTop
            };
        });
        assert.ok(Math.abs(report.topGap - report.bottomGap) < 0.5);
        assert.ok(report.topGap > 0 && report.topGap < 2);
        assert.equal(report.marginBottom, '0px');
        assert.equal(report.paddingTop, '0px');
    });
});
