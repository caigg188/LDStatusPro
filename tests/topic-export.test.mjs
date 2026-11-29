import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { cleanExportHTML, exportUrl, prepareExportHTML, htmlToMarkdown, ExportResources, EXPORT_EXTRA_CSS } from '../src/core/topic-export.mjs';
import * as topicExport from '../src/core/topic-export.mjs';
import { renderMarkdown } from '../src/core/sanitize.mjs';
import { createTranslator } from '../src/i18n/index.mjs';

const origin = 'https://forum.invalid';
const { window } = new JSDOM('', { url: origin });
const document = window.document;

test('archive removes executable markup, normalizes links and chooses the full lightbox image', async () => {
    const seen = [];
    const html = await prepareExportHTML('<h2 id="title">A <em>heading</em></h2><a href="#title">jump</a><script>alert(1)</script><img src="/x" onerror="alert(1)"><a href="javascript:alert(1)">bad</a><a class="lightbox" href="//cdn.invalid/full.png" title="原图"><img src="/thumb" srcset="/preview 2x" data-src="/lazy" loading="lazy"></a>', { document, origin, postNumber: 2, embed: true, resources: { embed: async url => { seen.push(url); return 'data:image/png;base64,YQ=='; } } });
    assert.ok(!html.includes('<script') && !html.includes('onerror') && !html.includes('javascript:'));
    assert.ok(!html.includes('srcset') && !html.includes('data-src'));
    assert.ok(html.includes('<em>heading</em>'));
    assert.ok(html.includes('href="#post-2-title"'));
    assert.deepEqual(seen, [origin + '/x', 'https://cdn.invalid/full.png']);
    assert.equal(exportUrl('javascript:alert(1)', origin), '');
});

test('media, math source, folding, emoji and complex tables preserve meaningful content', async () => {
    const html = await prepareExportHTML('<details><summary>展开</summary><p>内容</p></details><iframe src="https://video.invalid/embed/1" title="演示"></iframe><span class="math">x^2</span><img class="emoji" src="/emoji.png" alt=":smile:"><table><tr><td colspan="2">合并</td></tr></table>', { document, origin, pdf: true });
    assert.match(html, /<details open="">/); assert.match(html, /演示/); assert.ok(!html.includes('iframe'));
    const md = htmlToMarkdown(html, { document, origin });
    assert.match(md, /x\^2/); assert.match(md, /colspan="2"/); assert.match(md, /:smile:/);
});

test('Discourse lightbox icons do not create blank print areas and static SVG paint references survive namespacing', async () => {
    const html = await prepareExportHTML('<div class="lightbox-wrapper"><a class="lightbox" href="/image.png"><img src="/thumb.png"><div class="meta"><svg class="svg-icon"><use href="/sprites.svg#image"></use></svg><span class="filename">图</span><span class="informations">1262×572</span><svg class="svg-icon"></svg></div></a></div><svg viewBox="0 0 10 10"><defs><linearGradient id="paint"><stop stop-color="red"/></linearGradient></defs><rect width="10" height="10" fill="url(#paint)"/></svg>', { document, origin, postNumber: 3 });
    assert.ok(!html.includes('svg-icon'));
    assert.match(html, /export-image-caption/);
    assert.match(html, /图 · 1262×572/);
    assert.match(html, /id="post-3-paint"/);
    assert.match(html, /fill="url\(#post-3-paint\)"/);
});

test('Markdown preserves code whitespace, escaping, long fences, list numbering and headerless tables', () => {
    const source = '<p>literal * and [label]</p><p>1. literal number</p><p>- literal dash</p><p>~~literal tildes~~</p><pre><code class="language-js">a\n\n\n````\nb\n</code></pre><ol start="9"><li>nine<ul><li>child</li></ul></li><li>ten</li></ol><table><tr><td>first</td></tr><tr><td>second</td></tr></table>';
    const md = htmlToMarkdown(source, { document, origin });
    assert.ok(md.includes('literal \\* and \\[label\\]'));
    assert.ok(md.includes('1\\. literal number')); assert.ok(md.includes('\\- literal dash')); assert.ok(md.includes('\\~\\~literal tildes\\~\\~'));
    assert.ok(md.includes('`````js\na\n\n\n````\nb\n`````'));
    assert.match(md, /9\. nine/); assert.match(md, /10\. ten/); assert.match(md, /\n   - child/);
    assert.equal((md.match(/first/g) || []).length, 1);
    const indented = htmlToMarkdown('\n    <p>normal  words\n    wrap</p>\n    <div>\n        <a href="/x">link</a>\n    </div>', { document, origin });
    assert.ok(indented.includes('normal words wrap'));
    assert.ok(!renderMarkdown(indented).includes('<pre'));
});

test('model Markdown formats tables and nested lists without loading remote model images; only known floors link', () => {
    const html = renderMarkdown('|a|b|\n|-|-|\n|1|2|\n\n- **item**\n  - child\n\n[第491楼] [第999楼]\n\n![x](https://track.invalid/image)', { site: origin, topicId: 42, postNumbers: [491] });
    assert.match(html, /<table>/); assert.match(html, /<strong>item<\/strong>/); assert.match(html, /href="https:\/\/forum.invalid\/t\/42\/491"/);
    assert.ok(!html.includes('/42/999') && !html.includes('<img'));
    assert.ok(!cleanExportHTML('<img src=x onerror=alert(1)><svg onload=alert(1)></svg>', document).includes('onerror'));
});

test('grouped and full-width floor citations link every supplied floor and leave unknown ones plain', () => {
    const env = { site: origin, topicId: 42, postNumbers: [2, 7, 8, 12, 14] };
    const html = renderMarkdown('[第7楼,8楼,13楼] 【第12楼】 [第2, 第14楼]', env);
    assert.match(html, /t\/42\/7/); assert.match(html, /t\/42\/8/); assert.match(html, /t\/42\/12/);
    assert.match(html, /t\/42\/2"/); assert.match(html, /t\/42\/14/);
    assert.ok(!html.includes('/42/13'));
    const unknown = renderMarkdown('[第99楼] 【第99楼，第2楼】', env);
    assert.ok(unknown.includes('[第99楼]'));
    assert.ok(unknown.includes('【第99楼，<a'));
    assert.equal((html.match(/<a /g) || []).length, 5);
    assert.match(html, /\[<a[^>]*>第2楼<\/a>, <a[^>]*>第14楼<\/a>\]/);
});

test('assets are deduplicated, bounded and visibly reported when they cannot be embedded', async () => {
    let calls = 0;
    const resources = new ExportResources({ document, origin, interval: 0, maxImage: 4, gm: options => {
        calls++; queueMicrotask(() => options.onload({ status: 200, response: new window.Blob(['12345'], { type: 'image/png' }) })); return { abort() {} };
    } });
    const url = 'https://cdn.invalid/image.png';
    assert.deepEqual(await Promise.all([resources.embed(url), resources.embed(url)]), [url, url]);
    assert.equal(calls, 1); assert.equal(resources.warnings.length, 1);
    const controller = new AbortController(); controller.abort();
    await assert.rejects(new ExportResources({ document, origin, signal: controller.signal }).embed(url), { name: 'AbortError' });
});

test('media placeholders resolve through the injected translator or the built-in Chinese fallback', async () => {
    const source = '<audio></audio><img src="javascript:bad">';
    const localized = await prepareExportHTML(source, { document, origin, t: createTranslator('en-US').t });
    assert.ok(!localized.includes('media.audioNote'), localized);
    assert.ok(!localized.includes('media.visitOriginal'), localized);
    assert.ok(!localized.includes('media.imageUnavailable'), localized);
    assert.match(localized, /Audio content requires an internet connection:/);
    assert.match(localized, /Open the original post/);
    assert.match(localized, /\[Image URL unavailable\]/);

    const fallback = await prepareExportHTML(source, { document, origin });
    assert.ok(!fallback.includes('media.audioNote'), fallback);
    assert.ok(!fallback.includes('media.visitOriginal'), fallback);
    assert.ok(!fallback.includes('media.imageUnavailable'), fallback);
    assert.match(fallback, /音频内容需联网查看：/);
    assert.match(fallback, /请访问原帖/);
    assert.match(fallback, /\[图片地址不可用\]/);
});

test('image failures, progress and math labels follow the injected locale with a Chinese standalone fallback', async () => {
    for (const locale of ['zh-CN', 'en-US', null]) {
        const t = locale ? createTranslator(locale).t : null;
        const expected = createTranslator(locale || 'zh-CN').t;
        for (const [callback, key] of [['onerror', 'core.warnings.imageDownloadFailed'], ['ontimeout', 'core.warnings.imageDownloadTimeout']]) {
            const progress = [];
            const url = 'https://cdn.invalid/image.png';
            const resources = new ExportResources({ document, origin, interval: 0, t, onProgress: state => progress.push(state), gm: options => {
                queueMicrotask(() => options[callback]()); return { abort() {} };
            } });
            assert.equal(await resources.embed(url), url);
            assert.deepEqual(resources.warnings, [{ url, reason: expected(key) }]);
            assert.equal(progress[0].message, expected('core.progress.savingImages', { current: 1, total: 1 }));
            assert.equal(progress[0].detail, expected('core.progress.imagesDetail', { size: '0.0', count: 1 }));
        }
        const html = await prepareExportHTML('<span class="math">x^2</span><p>原始正文</p>', { document, origin, t });
        assert.ok(html.includes(`data-export-label="${expected('core.media.mathSource')}"`), html);
        assert.match(html, /原始正文/);
    }
});

test('export CSS escapes string delimiters, controls and HTML end tags', () => {
    const label = "'\\\n\r\u0000</style><script>bad</script>";
    // The baseline has only the constant: exercise that actual output for the RED comparison.
    const getExportExtraCSS = topicExport.getExportExtraCSS || (() => EXPORT_EXTRA_CSS);
    const css = getExportExtraCSS(() => label);
    assert.ok(css.includes('\\27 \\5c \\a \\d \\0 \\3c /style\\3e '));
    const doc = new JSDOM(`<style>${css}</style><p>safe</p>`).window.document;
    assert.equal(doc.querySelectorAll('style').length, 1);
    assert.equal(doc.querySelectorAll('script').length, 0);
    assert.equal(doc.querySelector('p').textContent, 'safe');
    assert.equal(EXPORT_EXTRA_CSS, getExportExtraCSS(createTranslator('zh-CN').t));
});

test('Markdown image fallback localizes exports but standalone AI input retains Chinese', () => {
    const html = '<img src="/x.png"><img src="/y.png" alt="原始 alt">';
    const english = htmlToMarkdown(html, { document, origin, t: createTranslator('en-US').t });
    assert.match(english, /!\[Image\]/);
    assert.match(english, /!\[原始 alt\]/);
    assert.match(htmlToMarkdown(html, { document, origin }), /!\[图片\]/);
});
