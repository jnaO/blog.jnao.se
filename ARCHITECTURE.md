# Architecture

Next.js App Router, TypeScript, SCSS modules, pnpm, Biome, Vitest. Routes: the front page `/` (the post index) and posts at `/<slug>`. `AGENTS.md` is written by `next dev`; it points to the installed version's docs in `node_modules/next/dist/docs/`.

```
src/
  app/
    Document.tsx        Document({ lang }): <html lang class=fontVariables style=themeVariables() suppressHydrationWarning>, <head> with the inline headScript, <body> with <Masthead /> first, Vercel <Analytics />, the globals.scss import; siteMetadata (from constants.ts) and siteViewport (themeColor: light and dark paper). Rendered by layout.tsx
    headScript.ts       headScript: themeScript and printScript joined with `;`, the one inline <head> script in Document (see Theme and Print switch)
    headScript.test.ts  runs it against a fake document: both attributes set
    layout.tsx          root layout: Document with lang DEFAULT_LANG ("en"), siteMetadata, siteViewport
    page.tsx            the front page: every post from getPostSummaries, newest first, as title, date and summary, or an empty state; metadata via pageMetadata (see Front page)
    page.module.scss    its styles; an inline-size container named front (see Front page)
    page.test.ts        renders the page with getPostSummaries mocked: order, links, lang, entry order, no images, empty state, metadata
    not-found.tsx       themed 404 for unmatched URLs and unknown slugs (title "Page not found", link to /); styles in not-found.module.scss
    [slug]/page.tsx     a post: generateStaticParams from getPostSlugs, dynamicParams = false, generateMetadata via pageMetadata (article, standfirst as description, lead image as og:image), article markup with its children inside LightboxProvider (see Post page below)
    sitemap.ts          /sitemap.xml: the front page (lastModified = newest post date) then one entry per getPosts() post, newest first
    sitemap.test.ts     with getPosts mocked
    robots.ts           /robots.txt: allow all, Content-Signal "ai-train=no, search=yes, ai-input=yes" (Epic decision 10) via rules.other, Sitemap line
    robots.test.ts
    admin/page.dev.tsx  the dev-only /admin index: guardAdminPage() first, then every post (drafts included), newest first: title linking to /<slug>, an Edit link to /admin/<slug> (aria-label "Edit <title>"), date, a Draft marker; or an empty state; robots noindex (see Admin)
    admin/page.module.scss  its styles; theme tokens only
    admin/page.test.ts  with the gate and getPosts mocked: gate runs first, order, links, Edit links, drafts, the form, empty state
    admin/[slug]/page.dev.tsx  the dev-only post editor at /admin/<slug>: guardAdminPage(), getPost with drafts, notFound for an unknown slug, then PostEditor; imports post.scss; metadata title "Edit: <title>", robots noindex; params typed by hand (see Editor)
    admin/[slug]/page.test.ts  with the gate, loader and PostEditor mocked: gate first (page and metadata), notFound, the props PostEditor gets, metadata
    admin/api/posts/route.dev.ts  POST /admin/api/posts { title } → createPost (see Admin)
    admin/api/posts/[slug]/route.dev.ts  PUT /admin/api/posts/<slug> { meta, markdown } → savePost; params typed by hand
    admin/api/posts/[slug]/images/route.dev.ts  POST /admin/api/posts/<slug>/images (multipart file) → saveUpload; 411 without a whole-number Content-Length and 413 over the cap, both before reading the body
    admin/api/posts/[slug]/images/route.test.ts  with images mocked: status mapping, 411 and 413 before the body is read, the gate first
    admin/api/posts/[slug]/videos/route.dev.ts  POST /admin/api/posts/<slug>/videos?name=<file name> (raw body) → publishVideo, replied as NDJSON progress; imports src/video (see Admin)
    admin/api/posts/[slug]/videos/route.test.ts  with publishVideo and readR2Env mocked: check order before the body is read, the NDJSON lines, the error copy, the temp directory removed, 409 while busy
    admin/api/posts/[slug]/videos/poster/route.dev.ts  POST /admin/api/posts/<slug>/videos/poster { src, at } → replacePoster on the published file; imports src/video (see Admin)
    admin/api/posts/[slug]/videos/poster/route.test.ts  with replacePoster mocked: the gate first, refused srcs and times, the hint, the error copy
    admin/api/posts/route.test.ts  both handlers with postWrites mocked: status mapping, 415, bad JSON, the gate first
    [slug]/index.md/route.ts  GET /<slug>/index.md (a post as Markdown): generateStaticParams from getPostSlugs, dynamicParams = false, postMarkdown(getPost(slug)), 404 for an unknown slug; params typed by hand
    llms.txt/route.ts   GET /llms.txt: siteSummary(getPostSummaries()), text/plain, force-static
    index.md/route.ts   GET /index.md (the front page as Markdown): the same siteSummary, text/markdown, force-static
    feed.xml/route.ts   GET /feed.xml: rssFeed(getPostSummaries()), application/rss+xml, force-static (see Feeds and discovery)
    opengraph-image.tsx /opengraph-image: ImageResponse card (lightColours paper and ink, SITE_NAME in Niconne, three lozenges in the accents); reads the bundled Niconne TTF via niconne.ts; exports alt, size, contentType
    niconne.ts          readNiconne(): the bundled font file as a Buffer
    niconne.test.ts
    fonts/              Niconne-Regular.ttf (Vernon Adams, SIL OFL 1.1; the card's font, since Satori cannot read woff2) and its OFL.txt
    shareImage.ts       SHARE_IMAGE { src '/opengraph-image', alt, width 1200, height 630 }
    shareImage.test.ts
    pageMetadata.ts     pageMetadata({ path, title, description?, image?, type?, publishedTime? }) → title, description, alternates (canonical and the feed's FEED_ALTERNATES types) and a complete openGraph (Next replaces the layout's openGraph wholesale). og:image is the page's image, else SHARE_IMAGE (a root opengraph-image file does not reach segments that set their own openGraph); type 'article' adds publishedTime
    pageMetadata.test.ts
    globals.scss        theme tokens (see Theme), --fade-duration (150ms) and --ease-in-out (cubic-bezier(0.333, 0, 0.667, 1)), equal to FADE_MS and easeInOut in print/reveal.ts and used by the masthead toggles, font stacks, box-sizing reset, body paper/ink/serif
  chrome/
    JnaoMark.tsx        the jnao.se logo as an inline svg (aria-hidden, 20px, gradient ids prefixed jnao-mark-); the masthead's last link
    Masthead.tsx        the sticky bar at the top of every page (see Chrome); server component, its <header> is ChromeBar
    HomeLink.tsx        client component: the SITE_NAME link to /, with aria-current="page" on /
    HomeLink.test.ts
    ChromeBar.tsx       'use client'; the bar's <header data-shown>, driven by nextChrome from scroll, mouse pointermove, an idle timer and the cursor/touch media query
    Masthead.module.scss  its styles; height var(--chrome-height)
    ThemeSwitch.tsx     'use client'; the light / auto / dark switch in the controls group (see Theme)
    ThemeSwitch.module.scss  its styles; the pressed segment follows html[data-theme]
    PrintSwitch.tsx     'use client'; the newspaper print on/off button in the controls group (see Print switch)
    PrintSwitch.module.scss  its styles; pressed while html has no data-print
    PrintSwitch.test.ts the server render: pressed, named "Newspaper print"
    visibility.ts       nextChrome(state, event, top): the pure show/hide reducer for the bar; initialChrome, IDLE_MS (2000), SCROLL_SLOP (8) (see Chrome)
    visibility.test.ts  every show/hide rule in cursor and touch mode
  posts/
    extensions.ts       postExtensions: the one Tiptap extension list used to parse, write and render posts; StarterKit subset (its paragraph off) + Paragraph, Figure, Video, PullQuote, SectionBreak, FootnoteReference, Footnotes, Footnote
    markdown.ts         parseMarkdown(md) → Tiptap JSON with footnotes numbered (assertSupported, assertFootnotes, assertVideoIds, manager.parse, numberFootnotes; throws UnsupportedMarkdownError first), serializeMarkdown(doc) → Markdown; one module-scope MarkdownManager with its own Marked instance
    render.ts           renderPostBody(doc) → React element, via @tiptap/static-renderer/pm/react; nodeMapping renders each figure node as PostFigure with loading="lazy" and each video node as PostVideo
    PostFigure.tsx      PostFigure({ lead?, size?, float?, caption?, ...image }): the published figure (see Post page); server component around OpenableImage (given the caption too), which is a plain PrintedImage outside a LightboxProvider. Used by render.ts for body figures, by [slug]/page.tsx for the lead and by the editor's PostEditor for its lead
    PostFigure.test.ts
    PostVideo.tsx       PostVideo({ src, poster, alt?, width?, height?, size?, float?, start?, caption? }): the published video (see Post page); server component: the figure, the figcaption and PlayableVideo. Used by render.ts
    PostVideo.test.ts
    PlayableVideo.tsx   'use client'; PlayableVideo({ id, src, poster, alt?, width?, height?, start }): div.frame around the <video> and the play mark (phases static, ready, played; see Post page)
    PlayableVideo.module.scss  its styles: the frame and the mark; --light-paper, --light-ink and --light-rule only
    videoPlayback.ts    VIDEO_ID_PREFIX ('video-', also used by nodes/video.ts), seekVideo(media, seconds) with the structural type SeekableMedia, parseVideoHash(hash) → { id, seconds? } | undefined, videoTarget(hit, id, start, current), restoresScroll(type), isRepeatHashClick(click, link, page), pauseUnlessStarted(own, started) with the structural type PausableMedia; imports only src/lib/clock.ts, so client code may use it
    videoFullscreen.ts  startsFullscreen({ coarse, landscape }), enterFullscreen(video, doc) → 'standard' | 'webkit' | undefined (requestFullscreen where document.fullscreenEnabled, else webkitEnterFullscreen, retried once on loadedmetadata when it throws before metadata; refusals ignored), exitFullscreen(video, doc) (whichever API shows this video); postVideoPreload({ coarse, landscape }) → 'metadata' | 'none'; structural types FullscreenVideo, FullscreenDocument; no imports, so client code may use it
    videoFullscreen.test.ts  every branch against fake video and document objects
    videoPlayback.test.ts  seekVideo against a fake media object; parseVideoHash; isRepeatHashClick; restoresScroll; pauseUnlessStarted
    nodes/
      paragraph.ts      Paragraph (@tiptap/extension-paragraph whose Markdown output goes through escapeBlockStarts); escapeBlockStarts(markdown): backslash-escapes a line start CommonMark reads as a heading, list item or thematic break
      figure.ts         Figure node; exports FIGURE_SIZES, FIGURE_FLOATS and their types FigureSize, FigureFloat, and what video.ts reuses: DEFAULT_SIZE, DEFAULT_FLOAT, IMAGE_LINE (the image-line regex source), pick, layoutFromWords, layoutFromElement, layoutWords, escapeAlt, unescapeAlt, writeAlt, writeSrc
      video.ts          Video node (`:::video`); exports videoId(src) → `video-<stem>` (throws for a src outside the pattern) and assertVideoIds(tokens) (the duplicate-id check, called by parseMarkdown)
      pullQuote.ts      PullQuote node
      sectionBreak.ts   SectionBreak node (parses marked's `hr` token)
      footnote.ts       FootnoteReference (inline `[^label]`), Footnotes (the block of definitions) and Footnote (one definition) nodes, with their inline and block tokenizers
      container.ts      containerStart(name): the `start` function for a `:::name` block tokenizer; assertSingleLine for container content on write; escapeRegExp
      nodes.test.ts     round trips, edge cases and HTML for the custom nodes
    postFile.ts         PostMeta, PostImage; parsePostFile(source, slug) → { meta, markdown }, serializePostFile(meta, markdown), isValidSlug(slug), SLUG_SOURCE (the slug regex source, also used by feeds/negotiation.ts). No fs or Tiptap imports
    postFile.test.ts    defaults, write order, round trips, validation errors, slugs
    loader.ts           getPosts, getPostSummaries, getPost, getPostSlugs, newestFirst (see Loader below)
    imageDimensions.ts  measurePostImages(meta, doc, publicDir): fills width/height on figure nodes (from `src`), video nodes (from `poster`) and meta.image; orientedSize for EXIF 5–8
    loader.test.ts      temp-directory fixtures with generated PNG headers
    excerpt.ts          excerpt(doc, max = 200): the first top-level paragraph with text, as plain text; over max code points it is cut at the last word boundary if that keeps more than half of max, else hard at max, then trailing punctuation is dropped and an ellipsis added; undefined without one
    excerpt.test.ts
    date.ts             formatPostDate(date, lang): Intl long date, in UTC
    content.test.ts     every post in content/posts (drafts included) loads, and no summary contains a footnote marker
    sample.test.ts      content/posts/sample.md loads, re-serialises byte for byte, uses every block (footnotes and a video with a start time and a caption included), size and float, and floats every size
    testing.ts          test fixture helpers (text, paragraph, doc, link, renderHtml, attributes(html, tag): the first tag's attributes)
    supported.ts        assertSupported(tokens), UnsupportedMarkdownError: rejects marked tokens the renderer has no handler for; also exports snippet and children for footnotes.ts
    footnotes.ts        assertFootnotes(tokens): the footnote rejections (see Posts); numberFootnotes(doc): sets `number` on every reference and note by order of first reference (labels case-folded), and sorts the notes into that order; fold(label)
    blockStarts.test.ts  paragraph text starting like a heading, list item or thematic break round-trips as text
    markdown.test.ts    round trips for the standard blocks, no-DOM check, inline code and link HTML, unsupported Markdown errors
  theme/
    colours.ts          lightColours, darkColours, PAPER, themeVariables(), contrast(); derived from the source paper and ink (see Theme)
    colours.test.ts     pins the derived palette; 4.5:1 checks
    themeChoice.ts      THEME_KEY, THEME_CHOICES, parseThemeChoice, readThemeChoice, storeThemeChoice, applyThemeChoice, themeScript (see Theme)
    themeChoice.test.ts runs themeScript against a fake document and checks it matches applyThemeChoice
    fonts.ts            fontVariables: the next/font/google variable classes for Libre Caslon Text, Niconne, Libre Franklin
  print/
    settings.json       the newspaper-image print settings, in the settings tool's export format (JSON.stringify(DEFAULT_SETTINGS, null, 2)); paper and ink are the light theme's in both themes
    settings.test.ts    pins paper and ink to lightColours
    PrintedImage.tsx    'use client'; PrintedImage({ src, alt, width?, height?, loading?, fetchPriority?, children?, clean?, onSettled? }): a span.root holding children, then a <button aria-pressed> around NewspaperImage (settings.json, printIn always on, style display: block, fade from the reveal, which goes to clean while print is off), disabled while print is off; data-print-fading on the button while print is off and the fade has not reached clean; the mouse hover is on the root; renders NewspaperImage while near the viewport (nearViewport.ts) or when no print can be made (no WebGL2, or the canvas was removed), else UnprintedImage with the last measured aspect ratio as `aspect-ratio`; printIn is off while the reveal target is clean; see Post page and Print switch
    UnprintedImage.tsx  UnprintedImage({ ...PrintedImageProps, paper }): NewspaperImage's root span and img with the same attributes and inline styles and no canvas, under an aria-hidden paper span (absolute, inset 0, background settings.paper, opacity `paper`)
    UnprintedImage.test.ts  its server render equals NewspaperImage's with the canvas removed and the paper span excluded
    PrintedImage.module.scss  the root (block, relative) and the button: block, full width, unstyled, pointer cursor, focus-ring-inset mixin (the focus ring on a ::after above the print, so it shows with print on, off and without WebGL2); hides the canvas and the paper span under html[data-print="off"] unless the button has data-print-fading
    PrintedImage.test.ts  the button's name, state and markup
    nearViewport.ts     'use client'; PRINT_BAND (1), FREE_BAND (2) (viewport heights), PRINT_MARGIN ('100% 0px'), FREE_MARGIN ('200% 0px'), outsideBand(rect, viewportHeight, band), nextNear(near, band, intersecting) (the print band sets near when it intersects, the free band clears it when it does not, anything else keeps it), useNearViewport(ref) (starts true; a layout effect clears it for an element outside the free band; one IntersectionObserver per margin; stays true without IntersectionObserver)
    nearViewport.test.ts  nextNear for every band, intersecting and near combination; outsideBand
    contextKeeper.ts    keepPrintContextOpen(): holds one image-less createSharedPrinter (newspaper-image/core) for the page's lifetime, so the shared WebGL2 context and shader stay open when the last print unmounts; false without WebGL2
    contextKeeper.test.ts  with createSharedPrinter mocked: one printer, true and false results
    reveal.ts           nextReveal(state, 'enter' | 'leave' | 'toggle'), revealTarget(state, clean = false, printOff = false) (clean or printOff force 1), printFading(printOff, progress), stepFade(current, target, elapsedMs), initialReveal, FADE_MS (150), easeInOut(p) (3p² − 2p³): the pure reveal rules
    reveal.test.ts
    printChoice.ts      PRINT_KEY, PrintChoice ('on' | 'off'), parsePrintChoice, readPrintChoice, storePrintChoice, applyPrintChoice, printScript (see Print switch)
    printChoice.test.ts runs printScript against a fake document and checks it matches applyPrintChoice
    printStore.ts       printStore (createChoiceStore over printChoice.ts), getPrintServerSnapshot ('on'); the one instance PrintSwitch and every PrintedImage read
  lightbox/             the published post's full-screen image viewer (see Post page, Lightbox)
    LightboxProvider.tsx  'use client'; LightboxProvider({ children }): LightboxContext ({ register(element, item) → unregister, open(element) }), a registry Map<Element, LightboxItem> (LightboxItem: { src, alt, width?, height?, caption? }); open sorts the registry with inDocumentOrder and renders Lightbox from that element's index; after it closes, focus goes to the opener's button (preventScroll) unless a link in it was followed
    OpenableImage.tsx   'use client'; OpenableImage({ caption?, ...PrintedImageProps }): with no LightboxContext, <PrintedImage {...image} /> and the caption is ignored; under one, a span.slot (display: contents; the registry key, registered in a layout effect) around PrintedImage, whose children slot holds an ExpandButton that calls open(slot)
    ExpandButton.tsx    ExpandButton({ label, onClick }): the corner <button data-expand> that opens the viewer (the bare expand glyph in a 2.75rem hit area, top right of its positioned parent, z-index 2); expandLabel(kind, alt) → 'Open image: <alt>' | 'Open image' | 'Open video: <alt>' | 'Open video'; ExpandKind
    Glyph.tsx           GLYPHS (expand: four outward corner brackets, collapse: four inward corners, previous and next chevrons; 24-unit paths) and Glyph({ name }): the aria-hidden svg, one 2-unit round stroke
    _glyph-button.scss  glyph-button mixin: an unstyled 2.75rem button around a 1.25rem glyph in --ink with a --paper drop-shadow halo, no plate, focus-outline; used by ExpandButton.module.scss and Lightbox.module.scss
    ExpandButton.module.scss  its styles: the glyph-button mixin; under (hover: hover) and (pointer: fine) opacity 0 until the parent is :hover or the button is :focus-visible, over --fade-duration
    OpenableImage.module.scss  .slot { display: contents }
    OpenableImage.test.ts  expandLabel; the plain render with no provider; under one the expand button first and the print toggle unchanged; no caption or dialog until opened
    Lightbox.tsx        'use client'; Lightbox({ items, start, onClose }): the <dialog> (showModal in a layout effect), its fade, scroll lock, close paths, the three-slide track, Previous/Next, the arrow keys and the swipes (useSwipe); Slide({ item, position, current, offsetY? }), Caption({ children })
    Lightbox.module.scss  the dialog, the --paper layer, the slide area, the image sizing, the caption layer and the glyph buttons
    dialogClick.ts      dialogClick(target) → 'link' (inside a[href]) | 'image' (inside img) | 'content' (inside figcaption or button, or no element) | 'background'
    dialogClick.test.ts
    gallery.ts          inDocumentOrder(elements) (a sorted copy, by compareDocumentPosition), step(index, delta, count) (clamped to [0, count − 1], no wrap-around)
    gallery.test.ts     inDocumentOrder with fake nodes; step at both ends and with one image
    gesture.ts          the touch and pen drag rules: AXIS_SLOP (10px), EDGE_DAMPING (0.3), STEP_DISTANCE (0.25 of the width), DISMISS_DISTANCE (0.15 of the height), FLICK_SPEED (0.5 px/ms), VELOCITY_WINDOW (100ms); lockAxis(dx, dy), dragOffset(dx, hasPrev, hasNext), releaseOutcome({ axis, dx, dy, vx, vy, width, height, hasPrev, hasNext }) → 'prev' | 'next' | 'dismiss' | 'stay', backgroundOpacity(dy, height), velocity(samples)
    gesture.test.ts
    useSwipe.ts         'use client'; useSwipe({ hasPrev, hasNext, onRelease(outcome, drag) }) → { drag, consumeClick, handlers }: pointer handlers for touch and pen (mouse ignored); drag ({ axis, dx, dy, width, height }) is set once the axis locks
  admin/                imported only by *.dev.ts(x) route files, so no production build bundles it (see Admin)
    gate.ts             adminGate({ nodeEnv, method, host, origin }) → 'ok' | 'not-found' | 'forbidden'; guardAdminRequest(request) → a 404/403 JSON Response or undefined; guardAdminPage() → notFound() unless ok
    gate.test.ts        every rejection path
    responses.ts        jsonError(status, error) → Response.json({ error }, { status }); postNotFound() (404); readJsonBody(request): 415 unless the content-type is application/json, 400 for unparseable JSON
    postWrites.ts       slugify(text) (ß æ ø ł đ þ and capitals transliterated, NFKD, marks dropped, lowercased, non-[a-z0-9] runs → '-', trimmed, cut to MAX_SLUG_LENGTH (80) at the last hyphen within it, else hard; '' when nothing is left), slugFromTitle(title) (slugify; undefined unless isValidSlug), localDate, createPost(title, { postsDir, today }), savePost(slug, input, { postsDir, publicDir }), postExists, postPath
    postWrites.test.ts  temp-directory fixtures as loader.test.ts
    images.ts           saveUpload(slug, { name, bytes }, { postsDir, publicDir }) → { src, width, height } | not-found | unsupported; MAX_EDGE (2400), MAX_UPLOAD_BYTES (40 MB)
    images.test.ts      fixtures generated by sharp
    videos.ts           what the video routes share without src/video: MAX_VIDEO_BYTES (4 GiB), INSERT_HINT, videoStem(fileName) (slugify of the stem, else 'video'), receiveVideo(body, file, maxBytes) (streams to the file, VideoTooLargeError past the cap), percentSender(send), ndjsonResponse(run), VideoEvent, VIDEO_COPY, videoErrorCopy(error, 'insert' | 'poster')
    videos.test.ts
    newPost.ts          submitNewPost(title, fetcher) → { slug } | { error }; NEW_POST_OFFLINE for a network failure or a body that is not JSON; the Fetcher type
    newPost.test.ts
    NewPostForm.tsx     'use client'; the admin index's title field and New post button: on 201 clears the field, announces "Created /<slug>." (role=status) and goes to /admin/<slug> with router.push; errors in a role=alert under the field
    NewPostForm.module.scss  its styles; theme tokens only
    NewPostForm.test.ts the server render: label, required field, submit button
    editor/             the post editor (see Editor)
      PostEditor.tsx    'use client'; PostEditor({ slug, meta, doc }): the post page's article markup with the body as a Tiptap editor, and the EditorBar
      EditorBar.tsx     'use client'; the bar fixed to the viewport's bottom edge: tools, status line (role=status: the uploadStatus text when given, else the save status; errors in role=alert), settings, Save, wrapping onto more rows; sets --editor-bar-height on <html> and calls onHeight; scrollMargin(barHeight)
      PostHeader.tsx    'use client'; the header with the h1 and standfirst as PlainEditables and the dateline as a date picker
      PlainEditable.tsx 'use client'; PlainEditable({ as, className, initial, placeholder, onChange, onEnter, ref }): an uncontrolled plaintext-only contenteditable; Enter is blocked and calls onEnter; data-empty and data-placeholder drive the placeholder
      PostSettings.tsx  'use client'; the bar's "Post settings" <details>: Language (text) and Draft (checkbox), plus children
      headerText.ts     singleLine(text) (line breaks → one space, trimmed), datelineText(date, lang) (formatPostDate, English for a tag Intl rejects)
      headerText.test.ts
      useSave.ts        useSave(slug, editor, meta, publishing?) → { dirty, status, save }: dirty state, Cmd-S/Ctrl-S, beforeunload and the link-click confirm (leavePrompt), also while publishing
      api.ts            saveMeta(meta), buildSave(meta, doc) → { post } | { error }, submitPost(slug, post, fetcher) → ok | { error }, uploadImage(slug, file, fetcher) → { src, width, height } | { error }, uploadVideo(slug, file, onEvent, fetcher) → { src, poster, width, height } | { error } (the file as the body; reads the NDJSON reply line by line, steps and progress to onEvent), requestPoster(slug, src, at, fetcher) → { poster } | { error }; Uploaded<T>, VideoProgress; SAVE_OFFLINE, UPLOAD_OFFLINE, VIDEO_OFFLINE, POSTER_OFFLINE
      api.test.ts
      leaveGuard.ts     navigatesAway(click, currentHref), linkClick(event): the link clicks that load another page in this tab; leavePrompt({ dirty, publishing }) → the confirm text, undefined when nothing is lost
      leaveGuard.test.ts
      editorExtensions.ts  editorExtensions: postExtensions with editor-only nodes swapped in by name (Figure: FigureView node view, Enter exits, priority 1000; Video: VideoView node view, Enter exits, priority 1000; PullQuote: Enter exits), plus CaptionKeys (Backspace and Delete around figure and video captions), Placeholder; BODY_PLACEHOLDER
      FigureView.tsx    'use client'; the Figure node view: the memoised PrintedImage in a contenteditable=false [data-figure-print] block, then the caption (NodeViewContent as figcaption); CAPTION_PLACEHOLDER, PRINT_ATTRIBUTE
      VideoView.tsx     'use client'; the Video node view: the memoised PrintedImage of the poster (posterSrc with its posterVersions version) in a contenteditable=false [data-figure-print] block, as FigureView, then the caption (NodeViewContent as figcaption, always present); no <video>
      FigureTools.tsx   'use client'; FigureTools (useEditorState over selectedFigure) renders FigureGroup, the bar's group for a figure or video: legend Figure or Video, size, float (column and wide only), alt text, a video's Start field, Poster time field and Set poster button (onSetPoster, posterBusy), Remove; selectedFigure(state) → { kind, pos, size, float, alt, start, src } | null; canSetPoster(text, busy)
      FigureTools.test.ts  selectedFigure and FigureGroup's server render: legend, controls, the Start field
      clockField.ts     readClockField(text) (0 when blank, undefined when parseClock rejects it, else seconds to whole milliseconds), clockFieldText(seconds) ('' at 0, else formatClock floor)
      clockField.test.ts
      posterVersions.ts createPosterVersions() → { get(path), bump(path), subscribe }, posterVersions (the one instance), posterSrc(path, version) (`?v=<n>` from 1): display-only poster versions, never in node attrs
      posterVersions.test.ts
      posterPreview.ts  createPosterPreview() → { get(src), set(src, seconds | undefined), clearIf(src, seconds), subscribe }, posterPreview (the one instance), previewLabel(seconds), previewState, PREVIEW_FAILED: the poster time being typed per video src
      posterPreview.test.ts
      PosterFramePreview.tsx  'use client'; PosterFramePreview({ src, seconds }): a muted, aria-hidden <video> of the published src (preload auto) over the poster, seeked with seekVideo; previewState(reached, seconds, failed) → loading | shown | failed decides: the video (data-ready) and the previewLabel line show only while the time it last landed on is the typed one, and a load error shows PREVIEW_FAILED instead
      figureCommands.ts figureAt(state) (a figure or video: CAPTIONED), figureBackspace(editor), figureDelete(editor) (both false at depth 0, as for a gap cursor), setFigureAttrs(editor, attrs), removeFigure(editor), setVideoPoster(editor, src, poster) (every video with that src whose poster differs)
      figureCommands.test.ts
      figureInsert.ts   figureSlot(doc, pos), insertFigure(editor, pos, image) (replaces an empty paragraph, node-selects the figure, scrolls) and insertVideo(editor, pos, video) (inserts without replacing; selection and scroll untouched) → the position after it, both at figureSlot with alt '', splitVideos(files) → { videos, others } by MIME type, or by a video file extension (mkv, avi, mov, mp4, webm …) when the type is empty, pastedFiles(clipboard)
      figureInsert.test.ts
      useImageUpload.ts useImageUpload(slug, editor) → { uploading, error, insertFiles(files, pos), uploadOne(file), clearError }: useUploadQueue over uploadImage and insertFigure, plus uploadOne for the lead image; IMAGE_TYPES
      useVideoUpload.ts useVideoUpload(slug, editor) → { video (the clip publishing now: { name, step?, progress? }), poster (the file whose poster is being made), error, insertFiles, setPoster(src, at), clearError }: useUploadQueue over uploadVideo and insertVideo; VIDEO_TYPES ('video/*')
      useUploadQueue.ts useUploadQueue(editor, upload, insert) → { uploading, setUploading, error, setError, busy, insertFiles, clearError }: the queue wiring both hooks share (transaction mapping, refocus, errors)
      uploadStatus.ts   uploadStatusText(video?, image?, poster?): the bar's upload status line (Sending, Encoding with a percent, Uploading; then an image's Uploading; then Making the poster); VideoPhase; nextUploadErrors(previous, { video, image }) → { video, image, shown } (shown: the most recent error still set)
      uploadStatus.test.ts
      uploadQueue.ts    createUploadQueue<T>({ upload, insert, onFile, onError, onDone, stopped }): add(files, pos), map(mapping), busy(); shouldRefocus(hadFocus, active, editorDom, body)
      uploadQueue.test.ts
      LeadImageControls.tsx  'use client'; the Post settings Lead image group: Choose…/Replace…, Remove, Alt text
      InsertTools.tsx   'use client'; the bar's insert group: Image and Video (hidden multi-file pickers; Video disabled while a clip publishes), then children (FootnoteButton)
      FootnoteButton.tsx  'use client'; inserts a footnote; disabled in a link, figure or video caption, pull quote or note
      footnoteRules.ts  footnoteFix(state) → Transaction | null, footnotePlugin(), insertFootnote(state, dispatch?) (a ProseMirror command), noteKeyBlocked(state, key)
      footnoteRules.test.ts  EditorState with footnotePlugin only, no DOM; every result passes parseMarkdown(toMarkdown(doc))
      editorExtensions.test.ts  the editor schema equals postExtensions' schema
      FormatTools.tsx   'use client'; the bar's formatting group and link field; keepEditorFocus (mousedown preventDefault for bar buttons)
      blockCommands.ts  exitBlock(editor, name), canPullQuote(editor), insideBlock(editor, names), insertSectionBreak(editor), FIXED_BLOCKS
      blockCommands.test.ts  headless Editor (element: null): commands only, no plugins
      Editor.module.scss  editor-only rules (ligatures, gap cursor, placeholders); theme tokens only
      toMarkdown.ts     toMarkdown(doc): serializeMarkdown without empty top-level paragraphs and without notes that no reference points to
      toMarkdown.test.ts  the sample body byte for byte; empty paragraphs dropped
  video/                the video encode module (see Video); imports only node:* and, with explicit .ts extensions, other src/video files, src/lib/clock.ts, src/posts/postFile.ts and src/constants.ts, because Node runs it directly
    encode.ts           Probe, Size, parseProbe(json), outputSize(size), maxrateBps(size, sourceBitrate?), encodeArgs, posterArgs, probeVideo(input), assertPosterTime(atSeconds, duration, hint?), encodeVideo(input, output, { onProgress? }) → { width, height, duration }, writePoster(input, output, atSeconds, size), HdrVideoError
    r2.ts               R2Config, readR2Env(env) (throws naming each missing R2_ variable), objectKey(slug, stem), objectUrl, awsEnv(r2, base), headObjectArgs, uploadArgs, objectExists, uploadVideo: the aws CLI through spawn
    publishVideo.ts     publishVideo({ input, slug, name, posterAt?, onProgress?, onStep?, env? }) → { src, poster, width, height, duration }; replacePoster({ input, slug, stem, atSeconds }); pickStem(name, taken)
    cli.ts              parseCommand(argv) → publish or poster command, USAGE
    run.ts              runCommand, runChecked, CommandError: spawn with an argv array and no shell
    r2.test.ts, publishVideo.test.ts, cli.test.ts
    encode.test.ts      pure tests, plus an ffmpeg block that is skipped when ffmpeg or ffprobe is not on PATH
  lib/
    clock.ts            parseClock(text) (reads `7`, `1:42`, `1:02:03`, with optional fractional seconds, as seconds; throws otherwise) and formatClock(seconds, 'floor' | 'ceil') (`m:ss`, or `h:mm:ss` from one hour): pure, no imports, erasable TypeScript only because Node runs it through src/video; the grammar of `pnpm video --poster`, `:::video` `start=` and the video deep-link fragment
    clock.test.ts
    choiceStore.ts      createChoiceStore<T>({ read, write, apply }): subscribe, getSnapshot, choose, sync; the external store behind ThemeSwitch and the print store, with the choice held in memory
    choiceStore.test.ts with the theme's read and write, including storage that throws on every call
  styles/
    post.scss           post content styles, shared with the editor (see Post page)
    _measures.scss      $column (42.5rem), $wide (62.5rem), $gutter (1.25rem); used by post.scss and page.module.scss
    _dateline.scss      dateline mixin: the dateline's type (Libre Franklin 0.75rem, 500, tracked 0.12em, uppercase, --ink-dim); used by post.scss and page.module.scss
    _link.scss          focus-outline mixin (2px --ink outline on :focus-visible); focus-ring-inset mixin (the same ring as an inset box-shadow on a z-index 1 ::after over the element's content, for elements whose positioned children would paint over an outline); text-link mixin (underline, hover, focus-outline), used by post.scss and not-found.module.scss
    _toggle.scss        toggle-button mixin (the masthead toggle: 1.75rem square icon button, --ink-dim, --ink on hover, background and colour transitions over --fade-duration, focus-outline) and toggle-pressed (--code-bg, --ink); used by ThemeSwitch.module.scss and PrintSwitch.module.scss
  proxy.ts              proxy(request): rewrites a request for / or a slug-shaped path whose Accept prefers text/markdown to its index.md route; config.matcher is a literal (Next reads it statically) that proxy.test.ts checks against SLUG_SOURCE
  feeds/
    accept.ts           prefersMarkdown(accept): true when text/markdown is listed with q > 0 and outranks text/html (higher q, or equal q and listed first; */* and text/* count as html but never select Markdown alone)
    accept.test.ts
    absoluteUrl.ts      absoluteUrl(path) = new URL(path, SITE_URL).href
    rss.ts              rssFeed(posts: PostSummary[]) → RSS 2.0 string (summaries only)
    rss.test.ts         empty channel, order, URLs, pubDate, dc:language, escaping, no summary
    siteSummary.ts      siteSummary(posts) → llms.txt / front-page Markdown: title, description, "## Posts" list (link, summary, ISO date) or "No posts yet.", "## Elsewhere" (feed, author)
    siteSummary.test.ts
    negotiation.ts      negotiationHeaders(): the Link and Vary headers for / and Vary for `/:slug(SLUG_SOURCE)`; markdownDestination(pathname, accept): the index.md path a Markdown request maps to, none for HTML-preferring requests, NON_POST_ROUTES (opengraph-image, admin) and paths that are not slug-shaped; relative imports only because next.config.ts imports it
    negotiation.test.ts pins the header and rewrite objects
    markdownText.ts     escapeMarkdown(text): backslash-escapes \ [ ] ( ) * _ ` < > in titles used as link text and headings
    markdownText.test.ts
    postMarkdown.ts     postMarkdown(meta, markdown): "# title", standfirst, "YYYY-MM-DD · <post URL>", then the source body unchanged
    postMarkdown.test.ts
    feedAlternate.ts    FEED_ALTERNATES: the alternates.types value that links the feed; used by pageMetadata and siteMetadata
  constants.ts          SITE_URL (https origin, no trailing slash), SITE_NAME, SITE_DESCRIPTION, AUTHOR_URL (https://jnao.se), MEDIA_ORIGIN (https://media.jnao.se, the R2 bucket's custom domain; see Video), FEED_PATH (/feed.xml, served by app/feed.xml/route.ts and linked from the masthead and every page's head)
  constants.test.ts     asserts SITE_URL is a bare https origin
  nextConfig.test.ts    pageExtensions per phase; the other settings in every phase
content/
  posts/<slug>.md       one Markdown file per post
  posts/sample.md       draft sample post using every block type, with a Punka video (the published clip, no file in the repo); renders under next dev only
public/
  images/<slug>/        that post's images, referenced as /images/<slug>/<file>
  images/sample/        bg.jpg, forest.jpg, fireweed.jpg (the owner's photos, all rights reserved, not under LICENSE; see NOTICE.txt there)
next.config.ts          exports (phase) => NextConfig: pageExtensions tsx, ts, jsx, js, plus dev.tsx and dev.ts only for PHASE_DEVELOPMENT_SERVER (see Admin); headers() and rewrites() from feeds/negotiation.ts; allowedDevOrigins for LAN dev access; experimental.agentUpgrade off (next dev then adds no upgrade block to AGENTS.md)
scripts/
  video.ts            the pnpm video CLI: parseCommand, then publishVideo or replacePoster; prints progress and the result (see Video)
  check-no-admin-route.sh  fails when .next/server/app/admin exists, either app paths manifest (.next/server/app-paths-manifest.json, .next/app-path-routes-manifest.json) has a key matching `"/admin["/]` (so /administrivia passes), or a manifest is missing; run after next build (see Admin)
LICENSE                 MIT, for the code; the sample photos are excluded (public/images/sample/NOTICE.txt)
pnpm-workspace.yaml     allowBuilds
.github/
  workflows/ci.yml     lint, test, tsc, build, then scripts/check-no-admin-route.sh, on pull requests and pushes to main
  workflows/deploy.yml production deploy on pushes to main, preview deploy on same-repo pull requests, via the Vercel CLI (vercel pull/build/deploy --prebuilt). The repo is SHA-256, which Vercel's Git integration cannot clone, so the Git integration is disconnected. Needs repo secrets VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID.
  dependabot.yml        weekly npm and GitHub Actions updates
```

## Chrome

`src/chrome/Masthead.tsx` renders the bar as the first child of `<body>`, so it is on every page. Its content is server-rendered and passed as `children` to `ChromeBar`, which renders the `<header>`. It is `position: sticky; top: 0`, `--chrome-height` (2.5rem, set in `globals.scss`) tall, on `--paper` with one `--rule` hairline below; its contents sit on the 62.5rem wide measure with at least 1.25rem side padding. `html` has `scroll-padding-top: var(--chrome-height)`.

- **Order:** the blog name (`HomeLink`: `SITE_NAME`, Niconne, links to `/`, `aria-current="page"` on `/`) on the left; on the right the controls group, the RSS icon link (`FEED_PATH`, `aria-label="RSS feed"`, 28px square) and last the jnao.se link (`AUTHOR_URL`, `target="_blank"`, `aria-label="jnao.se"`) holding `JnaoMark`, the logo as a 20px svg. `.mark` is `grayscale(1) opacity(0.75)` (plus `brightness(1.8)` on the dark theme, via `--mark-lift`) and returns to full colour on `:hover` and `:focus-visible` with a `filter` transition over `--fade-duration` and `--ease-in-out`.
- **Controls group:** `div.controls`, a flex row with a 0.25rem gap; `display: none` while empty. It holds `ThemeSwitch` then `PrintSwitch` (one 1.75rem icon button). With both in it, the bar has about 17px free at 360px before the jnao.se text became the 28px mark (about 19px more free; estimated, not measured) (49px with the theme switch alone, less the print switch's 28px and a 4px gap; derived, not measured in a browser).
- **Show/hide:** `ChromeBar` sets `data-shown="true|false"` on the `<header>` (`true` on the server) from `nextChrome` (`visibility.ts`); `top` is the bar's `offsetHeight`.
  - Mode: cursor while `(hover: hover) and (pointer: fine)` matches, touch otherwise; a `change` listener switches it.
  - Inputs: passive `scroll`, read in a `requestAnimationFrame` and clamped to `[0, max scroll]` (iOS reports overscroll outside it); `pointermove` with `pointerType === 'mouse'`, no button held (`buttons === 0`, so a scrollbar drag does not flicker the bar) and a `screenX`/`screenY` different from the last one (a browser may send a pointermove at an unchanged position while the page scrolls), with `overBar` = the event target is inside the bar; a mouse `pointerout` with a null `relatedTarget` (the pointer left the document) dispatches `leave`, which clears `overBar`; an `IDLE_MS` timer restarted on each pointer and leave event. A mode change also clears `overBar`.
  - Rules: at `y <= top` it is shown. Cursor: a scroll past `top` hides it unless the pointer is over the bar, pointer movement shows it, idle hides it unless over the bar. Touch: 8px (`SCROLL_SLOP`) of travel up since the last direction change shows it, 8px down hides it.
  - CSS: hidden is `opacity: 0; pointer-events: none` with a 200ms opacity transition; the bar stays sticky and keeps its height. `:has(:focus-visible)` overrides hidden, so keyboard focus shows the bar and a control focused by a mouse click does not. There is no `prefers-reduced-motion` branch (Epic decision 14).
  - The bar's descendants have `scroll-margin-top: calc(-1 * var(--chrome-height))`, which cancels `html`'s `scroll-padding-top` for them; without it, focusing a bar control scrolls the page.
- Links and controls are Libre Franklin 0.8125rem in `--ink-dim`, `--ink` on hover, with the `focus-outline` mixin; every target is at least 28×28px. The bar is one row at 360px; no link is hidden at narrow widths.

## Theme

The reader picks light, auto or dark with the switch in the masthead; auto, the default, follows the system theme.

| Token | Use | Light | Dark |
|---|---|---|---|
| `--paper` | background | `#fcfbf7` | `#212120` |
| `--ink` | text | `#161616` | `#cdcac3` |
| `--ink-dim` | meta, captions, standfirst | `#575652` | `#999792` |
| `--rule` | hairlines | `#c4c0b7` | `#434341` |
| `--code-bg` | inline code | `#e0dbd1` | `#2d2d2b` |
| `--cyan`, `--magenta`, `--yellow` | accents | `#0b5f82`, `#a01563`, `#686113` | `#48b4de`, `#e1549f`, `#eee14d` |

- **Source:** `src/theme/colours.ts` derives every value from paper `#fcfbf7`, ink `#161616` and the CMYK plates `#00a8ed`, `#eb148c`, `#ffed0d`, with newspaper-image's `pageColours.ts` algorithm and constants. Dark swaps paper and ink, lifts the paper towards the text, desaturates the text and softens it to at most 10:1. Each accent is the plate moved towards the ink until it reads at 4.5:1 on the paper. `colours.test.ts` pins the values and checks 4.5:1 for every token but `rule` and `code-bg`.
- **Wiring:** `Document` sets `--light-<token>` and `--dark-<token>` inline on `<html>`; `globals.scss` maps each `--<token>` to the light value, then to `light-dark()` under `@supports`; a browser without `light-dark()` gets the dark values under `@media (prefers-color-scheme: dark)`. `color-scheme: light dark` is on `:root`. `siteViewport.themeColor` uses `PAPER`, keyed by `prefers-color-scheme`.
- **Switch:** `src/chrome/ThemeSwitch.tsx`, a `role="group"` (`aria-label="Colour theme"`) of three `aria-pressed` icon buttons: Light (sun), Match system (half circle), Dark (moon). The choice is `localStorage.theme` (`THEME_KEY`): `light` or `dark`; auto removes the key, and any other value reads as auto. It is applied as `<html data-theme="light|dark">`, absent for auto. The server never renders `data-theme`, so every page stays static.
  - **Blocked storage:** `readThemeChoice` and `storeThemeChoice` touch `localStorage` only inside `try/catch`, because reading `window.localStorage` throws where storage is blocked; a blocked read is auto and a blocked write is ignored.
  - **Before paint:** `themeScript` (`src/theme/themeChoice.ts`) runs in `Document`'s one inline `<head>` `<script>`, `headScript` (`src/app/headScript.ts`: `themeScript;printScript`; the `;` keeps the second IIFE from being called on the first's result); it sets `data-theme` for a stored `light` or `dark`, inside `try/catch`. `<html>` has `suppressHydrationWarning`.
  - **After hydration:** the switch reads the choice with `useSyncExternalStore` (server snapshot `auto`) from a `createChoiceStore` (`src/lib/choiceStore.ts`) over `readThemeChoice`, `storeThemeChoice` and `applyThemeChoice`. The store keeps the choice in memory: read from storage on first use, set on click whether or not storage accepts the write, so the pressed button matches `data-theme` where storage is blocked. A click stores, applies and notifies; a `storage` event from another tab re-reads (`sync()`). The switch re-applies `data-theme` in a `useLayoutEffect`, because next dev's Strict Mode remount clears `<html>` attributes.
  - **CSS:** `:root[data-theme="light"|"dark"]` sets `color-scheme`, which `light-dark()` resolves against. The no-`light-dark()` fallback maps `--dark-*` under `:root[data-theme="dark"]` and under `prefers-color-scheme: dark` for `:root:not([data-theme="light"])`. The pressed segment is styled from `html[data-theme]`, so it is right before hydration. Each segment's `background-color` and `color` transition over `--fade-duration` with `--ease-in-out`, as the print switch's do.
  - **theme-color:** the metas stay keyed by the system theme; a forced choice does not change the browser UI colour. React 19 inserts a duplicate of a hoisted `<meta>` whose `content` changed before hydration, so neither `themeScript` nor `applyThemeChoice` touches them (`themeChoice.test.ts` checks this).
- **Print switch:** `src/chrome/PrintSwitch.tsx`, an `aria-pressed` icon button (halftone dots) after `ThemeSwitch`, with `aria-label` and `title` "Newspaper print"; pressed means print on. The choice is `localStorage.print` (`PRINT_KEY`): `off`; on removes the key, and any other value reads as on. It is applied as `<html data-print="off">`, absent for on; the server never renders it.
  - **Before paint:** `printScript` (`src/print/printChoice.ts`) is the second half of `headScript`; it sets `data-print="off"` for a stored `off`, inside `try/catch`. `PrintedImage.module.scss` hides every print canvas and every `UnprintedImage` paper span under `html[data-print="off"]` unless its button has `data-print-fading` (the server still renders the canvases, never with that attribute), so a reload with print off shows no print; a hidden canvas has zero size, so NewspaperImage draws nothing.
  - **After hydration:** `printStore` (`src/print/printStore.ts`), a `createChoiceStore` read by the switch and by every `PrintedImage` with `useSyncExternalStore` (server snapshot `on`). While print is off each `PrintedImage` button is `disabled`, which takes it out of the tab order.
  - **Switching:** the switch fades every print with the reveal's fade (`FADE_MS`, `easeInOut`, from wherever the fade is), in both directions: print off makes `revealTarget` 1, and the button carries `data-print-fading` until the fade reaches clean, so the canvas stays shown while it fades, then is hidden; print on removes `data-print` at once and the fade returns to the reveal state's target (a kept or hovered print stays clean). A print mounted while print is off starts clean with no fade (a layout effect reads `printStore` on mount, since the hydration render reads the server snapshot `on`) and with `printIn` off. An image beyond the free band (`UnprintedImage`) jumps to the target with no fade, so no print is mounted for a switch. No Reduce Motion branch. The switch has a `storage` listener (`sync()`) and re-applies `data-print` in a `useLayoutEffect`, as ThemeSwitch does. The pressed look comes from `html:not([data-print])`, so it is right before hydration. Read and write are inside `try/catch` as for the theme.
- **Changing the palette:** edit `SOURCE` or `PLATES` in `colours.ts` and update the pinned values in `colours.test.ts`. No colour literal lives in SCSS.
- **Fonts:** `--font-serif` (Libre Caslon Text 400/700, italics; body), `--font-display` (Niconne, 400 only, no italic; headlines, drop cap, pull quotes, masthead name), `--font-sans` (Libre Franklin, variable; meta and captions), `--font-mono` (system monospace stack, no web font). `next/font/google` downloads the fonts at `next dev` and `next build`, so a sandboxed run needs `fonts.googleapis.com` and `fonts.gstatic.com`.

pnpm blocks dependency build scripts unless listed in `allowBuilds` in `pnpm-workspace.yaml`. A new dependency with a build script needs an entry there (`true` to run it, `false` to skip it), or `pnpm install --frozen-lockfile` reports an ignored build script.

## Posts

Posts are Markdown. `postExtensions` is StarterKit with `codeBlock`, `strike`, `underline` and `horizontalRule` off, headings limited to H2 and H3, and Link without `target`/`rel`. The Markdown side is `@tiptap/markdown` (on `marked` 17); rendering is `@tiptap/static-renderer`. Both run in Node with no DOM.

- All `@tiptap/*` packages are pinned to one exact version: their peer dependencies on `@tiptap/core`/`@tiptap/pm` are exact.
- `MarkdownManager` registers its tokenizers on the global `marked` singleton unless it is given `marked: new Marked()`. Any other Markdown manager or editor `Markdown` extension needs its own instance too.
- Inline code (`` `x` ``) is a `code` mark rendered as `<code>`.
- `parseMarkdown` lexes with the same Marked instance and throws `UnsupportedMarkdownError` (`src/posts/supported.ts`) on the first construct the renderer cannot render: code blocks, strikethrough, tables, raw HTML (block or inline), task lists, headings other than H2/H3, images outside `:::figure`, and any `:::` line left in a paragraph or list item text (a malformed figure, video or pull quote, or an unknown container). The message quotes the line; the loader prefixes `Post "<slug>": `. Reference-style links are accepted. A new supported token type needs an entry in `SUPPORTED` there. `assertFootnotes` (`src/posts/footnotes.ts`) then rejects, naming the label or quoting the line: a reference with no definition, a definition with no reference, a label defined twice, a label referenced more than once (labels match without regard to case, as in GFM), a definition with no text, definitions anywhere but the last block of the post (including inside a blockquote or list; link reference definitions after them are allowed), a definition that continues onto a second line, and a reference inside a figure caption, a video caption, a pull quote, a note or link text.
- Paragraph text that would read back as another block is escaped on write with one backslash on its first character (`\# x`, `\- x`, `\+ x`, `1\. x`, `1\) x`, `\---`), on every line of the paragraph; `*` and `_` are escaped and `>` written as `&gt;` by the text writer. Such text round-trips as the same paragraph (`blockStarts.test.ts`).
- Parsed JSON omits default attrs. A hard break is written as two trailing spaces. `serializeMarkdown` output is the canonical form; Markdown → Markdown is identical only from canonical input.

### Post files

A post file is YAML frontmatter (YAML 1.2, via `yaml`) between `---` fences, a blank line, the Markdown body, and a final newline. A leading BOM is stripped, CRLF is read as LF, and the fences may carry trailing spaces or tabs. A YAML error is reported as `Post "<slug>": frontmatter is not valid YAML: …`. The slug is the file name; `isValidSlug` requires `^[a-z0-9]+(?:-[a-z0-9]+)*$` and rejects the reserved `admin`.

| Key | Type | Default |
|---|---|---|
| `title` | non-empty string | required |
| `standfirst` | string | omitted |
| `date` | `YYYY-MM-DD`, a real calendar date | required |
| `lang` | BCP 47 tag accepted by `Intl.getCanonicalLocales` | `en` |
| `draft` | boolean | `false` |
| `image` | `{ src, alt, caption? }` | omitted |

`serializePostFile` writes keys in this order, omits defaults, and does not fold long values. Parse errors name the slug and the field. `PostImage.width`/`height` are filled by the loader and never read from or written to frontmatter.

### Loader

`src/posts/loader.ts`. Every function takes `{ includeDrafts, postsDir, publicDir }`; `includeDrafts` defaults to `NODE_ENV === 'development'`, the directories to `content/posts` and `public` under `process.cwd()`.

- `getPosts()` → `PostMeta[]`, newest first, ties by slug ascending (`newestFirst`). Skips non-`.md` files, throws on a file name that is not a valid slug. Image dimensions are not measured here.
- `getPostSummaries()` → `{ meta, summary? }[]` in `getPosts` order; `summary` is the trimmed standfirst, else (no standfirst or a blank one) `excerpt` of the parsed body. It parses a body only when that fallback is needed, and measures no images. A parse error names the slug, as in `getPost`.
- `getPostSlugs()` → slugs for `generateStaticParams`.
- `getPost(slug)` → `{ meta, markdown, doc }`, or `undefined` for an invalid, unknown or excluded slug. `markdown` is the source body; `doc` is the parsed Tiptap JSON with figure, video poster and lead image `width`/`height` measured from the files (`image-size`).
- A video's `poster` is measured like a figure's `src`, and its size is the video's box (the poster is the video's exact output size). A missing poster, or one outside `public/`, fails with the slug and the poster src.
- An image `src` is measured by its URL path: `?query` and `#fragment` removed, percent-encoding decoded (malformed encoding throws). That path must start with a single `/` and resolve inside `publicDir`; a src that does not, or a file that cannot be measured, throws with the slug and src, which fails the build.

### Post page

`src/app/[slug]/page.tsx` renders, styled by `src/styles/post.scss`:

```html
<main>
  <article class="post" lang>
    <header>
      <h1>…</h1>
      <p class="standfirst">…</p>          <!-- only with a standfirst -->
      <time class="dateline" datetime="YYYY-MM-DD">…</time>  <!-- formatPostDate -->
    </header>
    <figure class="figure lead" data-size="wide">  <!-- only with an image; PostFigure lead -->
      <span class="slot">  <!-- OpenableImage; display: contents -->
        <span class="root">  <!-- PrintedImage's root; the hover handlers -->
          <button type="button" class="expand" aria-label="Open image: …" data-expand>…</button>  <!-- ExpandButton -->
          <button type="button" aria-pressed aria-label="Show without print: …">
            <span style="position:relative;display:block">  <!-- NewspaperImage's root -->
              <img src alt width height fetchpriority="high" style>
              <canvas aria-hidden="true" style></canvas>  <!-- the print -->
            </span>
          </button>
        </span>
      </span>
      <figcaption>…</figcaption>            <!-- only with a caption -->
    </figure>
    <div class="post-body">…</div>          <!-- renderPostBody(doc) -->
    <dialog class="dialog" aria-label="Image viewer">…</dialog>  <!-- only while the viewer is open -->
  </article>
</main>
```

- **Stylesheet:** `src/styles/post.scss` is a global stylesheet imported by the post page; the editor (#11) imports the same file. Its contract: content inside `article.post` > `.post-body`, with every selector under `.post`. `.post` is an `inline-size` container named `post` with `--column`, `--wide`, `--gutter` set from `_measures.scss`; the header and `.post-body` are `min(--column, 100cqi − 2 gutters)` wide and centred. Width-dependent sizes use `cqi` on descendants of `.post` (never `vw`), and breakpoints are `@container post` queries, so a pane lays out like the page at its own width. `.post-body` is `display: flow-root` and must stay in block flow for floats to wrap.
- **Type:** body Libre Caslon Text, `clamp(1.125rem, 1rem + 0.6cqi, 1.3125rem)` (18–21px), line-height 1.6; h1 Niconne `clamp(2.75rem, 1.6rem + 4.6cqi, 4.75rem)`, no letter-spacing (the script's joins meet only at zero); standfirst Caslon italic in `--ink-dim`; `.dateline` in the `dateline` mixin's type, between `--rule` hairlines; h2 Niconne 1.9em; h3 Libre Franklin 700. Niconne is set to `font-weight: 400` and never italic wherever used (one style only).
- **Blocks:** drop cap on `.post-body > p:first-child::first-letter` (`initial-letter: 3`, float fallback under `@supports not`); pull quote Niconne between hairlines; section break: three CSS-drawn lozenges in `--cyan`, `--magenta`, `--yellow` between hairlines; both `clear: both`. Lists indent 1.25em and hang their markers in containers ≥ 48rem. Inline code uses `--font-mono` on `--code-bg`. Footnotes: the reference is a `<sup>` with `line-height: 0`, its link in the text colour with no underline and the `focus-outline` mixin; the notes section is the last child of `.post-body`, `clear: both`, with a 1px `--rule` top border 3em below the content above it, 0.875em type and no heading; the `<ol>` takes the list rules; each note's `<p>` is inline, so the backlink (`text-link` mixin) follows its text. No transitions or animations.
- **Figures** (the editor toolbar's contract: offer a float only for `column` and `wide`). Each size sets `--w`, and a figure is `width: var(--w); margin-inline: calc((100% − var(--w)) / 2)`, which centres a figure wider than its parent. Images are `width: 100%; height: auto`, so their `width`/`height` attributes reserve the space. Captions are Libre Franklin 0.8125rem in `--ink-dim`; under a full figure the caption is column width. The lead figure is `data-size="wide"`. `--outdent` is `clamp(0px, (100cqi − column)/2 − gutter, (wide − column)/2)`, at most 160px.

  | size | float none | float left / right, container ≥ 60rem (`$floats-from`) | float left / right, below 60rem |
  |---|---|---|---|
  | `column` | the column | 40% of the column + `--outdent`, pulled `--outdent` past the column edge | the column |
  | `wide` | `min(1000px, 100cqi − 2 gutters)`, centred | 50% of the column + `--outdent`, pulled `--outdent` past the column edge | the column |
  | `full` | `100cqi`, edge to edge | float ignored: as float none | float ignored: as float none |

  Floats have a 1.75rem gap on their inner side and `clear` their own side; every non-floated figure, pull quote and section break `clear: both`.
  Below 45rem (`$bleed-below`: the column plus two gutters) every figure, the lead included, is `100cqi` edge to edge, whatever its size or float, and its caption is column width. The wide size's gutters come from `--figure-inset`, which that query sets to `0px` on the figure.
- **Video:** a `:::video` block is a `PostVideo` (`src/posts/PostVideo.tsx`) inside the same `figure.figure`, so every size, float and bleed rule above applies to it; `post.scss` adds `video` to the `img` rule (`display: block; width: 100%; height: auto`) and no video-specific layout rule. Markup:

  ```html
  <figure class="figure" id="video-<stem>" data-size data-float data-start="<seconds>">  <!-- data-start only when start > 0 -->
    <div class="frame">  <!-- PlayableVideo; position: relative -->
      <video src="<src>#t=<seconds>" poster width height controls preload="none" playsinline aria-label="<alt>"></video>  <!-- #t= only when start > 0; aria-label only with an alt -->
      <div class="print">  <!-- client only, from ready until the fade after the first play; position: absolute; inset: 0 -->
        <span class="root">  <!-- PrintedImage src=poster loading="lazy" clean -->
          <button type="button" class="mark" aria-label="Play video: <alt>">…</button>  <!-- only while the phase is ready -->
          <button type="button" aria-pressed>…print of the poster…</button>
        </span>
      </div>
    </div>
    <figcaption>…</figcaption>  <!-- only with a caption -->
  </figure>
  ```

  `#t=` starts no-JS playback at the start time; `controls` is the no-JS baseline. `Video.renderHTML` (nodes/video.ts) has no `controls` and no `#t=`: React drops an empty-string `controls`, so the published page maps the node to `PostVideo` through `nodeMapping`.
  - **Playback** (`PlayableVideo`, a client component that imports only React, `@/print/PrintedImage`, `@/print/reveal`, its module and `videoPlayback.ts`; it must not import `nodes/video.ts` or `postFile.ts`, which pull `@tiptap/core`, `marked` and `yaml` into the client bundle). Phases: `static` is the server render and the first client render (`controls`, no mark: the no-JS baseline); a mount effect moves to `ready` (no `controls`, the mark shown), or straight to `played` when the reader already started the video natively (`!paused || played.length > 0`); `played` keeps `controls` for good, through pause and end, and the video's `play` event moves there too (a play the mark did not start). Native controls therefore show from first paint until hydration; this is accepted. **The print:** from `ready` the poster is printed in from paper over the `<video>` by `PrintedImage`, only while near the viewport (hover, tap and the print switch as on images); the server render and a mount straight into `played` render none. When `played` begins, the print stays mounted with `clean` and `data-leaving` (`pointer-events: none`) for `FADE_MS`, then unmounts when the fade settles (`onSettled`; a timeout of ten times `FADE_MS` backs it), which frees its texture; `.print` is `inert` from `played`, and focus inside it moves to the `<video>`; `.frame` has `isolation: isolate`; it never returns, so a pause keeps the clean video.
  - **The mark** is a 3rem circle centred in the frame (`--light-paper` fill, `--light-rule` border, `--light-ink` triangle, in both themes like the poster), `aria-label` `Play video: <alt>` (`Play video` without an alt), no transition and no `prefers-reduced-motion` rule. A click calls `seekVideo(video, start)`, then `play()` (a rejection is caught: the controls are on and the browser shows its error state), then, on a touch device in landscape (`(pointer: coarse)` and `(orientation: landscape)`, read at the click), `enterFullscreen` (`videoFullscreen.ts`) in the same click, then `played`; a refused fullscreen request never stops playback. When a video ends while it is fullscreen (by any route, Chrome Android's rotate-to-fullscreen included), `onEnded` calls `exitFullscreen`. Rotating while a video plays starts no script fullscreen (an orientation change is not user activation). On a touch device in landscape (`(pointer: coarse)` and `(orientation: landscape)`, followed through the orientation query's `change` event) an effect switches the video's `preload` from `none` to `metadata` (`postVideoPreload`; a small range request per video), and back to `none` in portrait, because WebKit's `webkitEnterFullscreen` throws until metadata has loaded and a retry after the tap has no user activation; the server render keeps `preload="none"`. focus moves to the `<video>` once its controls render. It is a child of the poster's `PrintedImage`, outside the print's button, with `z-index: 2`: the first tab stop, then "Show without print". Every other click or tap on the poster toggles the reveal, and the pointer over the mark keeps the poster clean.
  - **Deep links:** each `PlayableVideo` follows `#video-<stem>` and `#video-<stem>@<clock>` for its own id (`parseVideoHash`), at mount, on `hashchange` and on a `document` click on a same-page `<a>` whose hash equals `location.hash` (primary button, no modifier, not default-prevented; the browser fires no `hashchange` for it; the listener never calls `preventDefault`). A match sets the target the mark plays from to `seconds`, or to the block's `start` for the bare form; the `@` form also calls `scrollIntoView()` on the frame (below the masthead through `scroll-padding-top`, instant), since the bare form is the browser's own fragment scroll. In the `played` phase it seeks at once, and a playing video keeps playing. It never calls `play()`. A time that does not parse gives the bare behaviour. A hash that names another video resets the target to `start`; a hash that names no video (a footnote link and its backlink) leaves the target alone. A seek that arrives before `played` (a deep link followed while `ready`, with the video then started natively: media keys, Picture-in-Picture) is applied when the phase becomes `played`; a video already started natively before hydration is not seeked. At mount of the document's first load only (a module flag cleared after the first mount-time follow, since the navigation type never changes during the tab's life), a reload or back/forward navigation (`PerformanceNavigationTiming.type`) skips the `scrollIntoView()` so the browser's restored scroll stays; the seek still runs. `videoTarget(hit, id, start, current)` and `restoresScroll(type)` hold these rules. All listeners are removed on unmount.
  - **One video at a time:** each `PlayableVideo` registers a capture-phase `playing` listener on `document` (media events do not bubble; `playing` fires only once data is playable, so a clip that fails to load pauses nothing) that calls `pauseUnlessStarted(video, event.target)`: its own video pauses when it is playing and another video started, whether by the mark, the native controls or media keys. A paused video keeps its phase and its controls. No registry, no transition, no Reduce Motion branch.
  - **`seekVideo(media, seconds)`** sets `currentTime`; when `readyState` is below 1 it sets it again once on `loadedmetadata`. Before metadata a set time is only a default playback start position, which does not apply for a target of 0, so `#t=` would win. A time that already equals the target is left alone only once metadata is loaded, because `currentTime` reads 0 before metadata.
- The lead `<img>` has no `loading="lazy"`; React emits a `<link rel="preload" as="image">` for it. Figure images in the body are lazy and get no preload.
- **Print:** every figure on the published page, the lead included, is a `PostFigure` (`src/posts/PostFigure.tsx`), which wraps the `<img>` in `PrintedImage` (`src/print/`) through `OpenableImage` (see Lightbox): newspaper-image's `NewspaperImage`, a `<span>` holding the `<img>` and an `aria-hidden` `<canvas>` with the CMYK print over it. `Figure.renderHTML` stays the plain `figure > img` form, for `parseHTML` and the editor (#11); `renderPostBody` replaces it through `nodeMapping`. The `<img>` carries the alt text, the dimensions and the server render; without WebGL2 the canvas is removed and the plain photo shows. NewspaperImage sets inline styles on the root (`position: relative`; `display: block` from PrintedImage), the `<img>` (`display: block; width: 100%; height: 100%`, object-fit cover) and the canvas (absolute, `pointer-events: none`); `.post img` still applies to the `<img>`. The print is on light paper (`#fcfbf7`) with ink `#161616` in both themes. Every print has `printIn`: its server render covers the canvas with paper, cleared by the first print or after 4s, plus a `<style>` with the cover keyframes; the first draw then plays the 600 ms print-in from paper. A print exists only near the viewport: `useNearViewport` (`nearViewport.ts`) sets it when the root is within one viewport above or below (`PRINT_MARGIN` `100% 0px`) and clears it beyond two (`FREE_MARGIN` `200% 0px`), staying as it was between; it starts true, so the server render and first client render are the print with its cover. Otherwise `PrintedImage` renders `UnprintedImage`: the same markup without a canvas, under a paper layer (`settings.paper`) whose opacity is `1 − easeInOut(progress)`, so only hover or tap shows the photo. `UnprintedImage`'s paper is `display: none` under `@media print`. Unmounting the print deletes its texture, while `keepPrintContextOpen` keeps the WebGL2 context and shader open; the first render's effects still upload a texture for every cached image before the layout effect's unmount takes effect; the reveal state lives in `PrintedImage`, so a kept image stays kept across a remount, and a remounted print prints in from paper again.
- **Reveal:** `PrintedImage` renders `<span class="root">` (`display: block; position: relative`) holding its optional `children`, then `<button type="button" aria-pressed aria-label="Show without print: <alt>">` (`Show without print` with an empty alt) around the print. `children` are drawn over the print outside the button and come first in the tab order; a child takes `z-index: 2` to paint above the button's focus ring. State `{ over, kept }` (`src/print/reveal.ts`): a mouse `pointerenter`/`pointerleave` (`pointerType === 'mouse'`) on the root, so the pointer over a child still counts as over the print, sets `over`; every `click` (mouse click, touch tap, Enter or Space) toggles `kept`, which is `aria-pressed`. The target fade is `clean || kept || over ? 1 : 0`, where the optional `clean` prop forces 1; `onSettled` is called once `clean` is set and the fade is at clean (with print off too, after the fade); a `requestAnimationFrame` loop moves a linear progress towards it at a constant rate (`FADE_MS` for a full run), from the current value when the target changes mid-way, and NewspaperImage's `fade` is `easeInOut(progress)`; the loop stops on arrival and is cancelled on unmount. `fadeStyle` 0 dissolves through the screen. The kept state lives in the component only, so it resets when the reader leaves the page. Touch never sets `over`, so a tap toggles. The fade is canvas drawing; there is no CSS transition and no `prefers-reduced-motion` branch, and `respectReducedMotion` is not passed (Epic decisions 9 and 14). Without WebGL2 the button still toggles `aria-pressed` and nothing visible changes.
- **Lightbox** (`src/lightbox/`): every published figure, the lead included, has a corner `ExpandButton` that opens a full-screen viewer; a click or tap on the image itself still toggles the print. Video posters are not in it. The post page wraps the article's children in `LightboxProvider` (no DOM of its own, so `.post > header` still matches); `PostFigure` renders `OpenableImage`, which registers its `span.slot` and the image's `{ src, alt, width, height, caption }`.
  - **Expand button:** `PrintedImage`'s first child (outside the print's button, so a tap on it never toggles the print, and first in the tab order), top right, `z-index: 2`. It is always shown on touch; under `(hover: hover) and (pointer: fine)` it is `opacity: 0` until its parent (the print's root) is hovered or it has `:focus-visible`, fading over `--fade-duration`. It is the bare four-corner expand glyph (`Glyph`, the glyph-button style: `--ink` with a `--paper` halo, legible over light and dark photos and over the print, in a 44px hit area). It stays enabled with print off. On close the provider focuses the opener's `[data-expand]`. Only the post page renders the provider, so the editor's lead (`PostEditor`, whose caption is a `PlainEditable`) stays a plain toggling `PrintedImage` and its caption renders once. The viewer order is the registry in document order (`inDocumentOrder`), so the lead comes first.
  - **Dialog:** a native `<dialog aria-label="Image viewer">` opened with `showModal()` in a layout effect (top layer above the masthead; the page behind is inert), rendered inside `article.post`, so `.post img` and `.post figcaption` apply to its content. It is fixed, `inset: 0`, 100% × 100%, with no margin, border, padding or max size, `overflow: hidden`, `overscroll-behavior: contain`; `::backdrop` is transparent. A `div.paper` layer (`--paper`, so it follows the theme) fills it. It fades in (`data-shown` set in the next animation frame) and out over `--fade-duration` with `--ease-in-out`, then `close()`; the dialog's `close` event unmounts it, whatever closed it. While it is mounted `html` has inline `overflow: hidden`. No history entry is pushed (Story #130 decision 7), and there is no `prefers-reduced-motion` branch.
  - **Track:** `div.track` (absolute, `inset: 0`) holds at most three slides, the current one and its neighbours, each at `left: <its index> × 100%`, and is `translateX(−index × 100%)` with a 200ms `transform` transition over `--ease-in-out`, so the neighbours are decoded before a step and a step slides the caption with its image. Slides other than the current one are `inert`. No wrap-around: at the first and last image the step does nothing.
  - **Stepping (mouse and keyboard):** Previous and Next (`aria-label` "Previous image" / "Next image", `data-step`), bare chevrons in the glyph-button style like the close button, vertically centred at the left and right edges inside the safe-area insets, shown only under `(hover: hover) and (pointer: fine)` and not rendered at their end. ArrowLeft and ArrowRight on the dialog step too. A layout effect on the index moves focus to the remaining step button, else the ×, when the focused end button was removed. DOM and tab order: the ×, Previous, Next, then the current slide's caption links.
  - **Swipes** (touch and pen; `pointerType === 'mouse'` is ignored): `useSwipe`'s pointer handlers are on the track, and the dialog has `touch-action: none` (so no pinch-zoom either). A drag locks to its dominant axis after 10px of travel (`lockAxis`) and only then captures the pointer, so a tap that never locks stays a click (a background tap closes, a caption link works); the click after a locked drag is swallowed (`consumeClick`). A second pointer cancels the drag. While dragging (`data-dragging` on the dialog) the track, slides and paper have no transition.
    - Horizontal: the track follows the finger 1:1, damped to 0.3× past the first or last image (`dragOffset`). On release it steps when the drag passed 25% of the width or the last 100ms of samples moved faster than 0.5 px/ms in the drag's direction, towards an existing neighbour only; otherwise it springs back. Either way the track's 200ms transition finishes the move.
    - Vertical, either direction: the current slide follows the finger (`translateY`) and the `--paper` layer's opacity is `backgroundOpacity` (1 → 0 over half the height), so the page shows through. Past 15% of the height or faster than 0.5 px/ms it dismisses: the slide is carried off by 100% in the drag's direction (200ms) while the dialog fades and closes; otherwise the slide and paper spring back over 200ms.
  - **Slide:** `figure.slide`, absolute, the track's full width and height, padded by the safe-area insets, holding one `div.area` (`container-type: size`, the image centred in it). The caption never moves the image: the image is sized against the whole area whether or not there is a caption, so two images of one ratio land on identical coordinates. The caption (`Caption`; the figure caption type from post.scss, centred on the column measure) is an absolute layer over the area at `top: min(50cqh + --image-height / 2, 100cqh − 4.5rem)`, where `--image-height` is `min(100cqh, 100cqw / --ratio)` for a sized image and `100cqh` for the unsized fallback: right under the image when 4.5rem or more is left there, else in a 4.5rem band at the bottom over the image, on `color-mix(in srgb, --paper 88%, transparent)`. Its `max-height` is `min(35cqh, the room under its top)`, past which it scrolls (`overflow-y: auto`, `overscroll-behavior: contain`). The caption is a scroll container, so its own `touch-action` applies to touches on it: `none` (the swipes work on it), or `pan-y` while `data-scrolls` is set (its text is taller than its box, measured in a layout effect and by a `ResizeObserver`), when a vertical drag on it scrolls the caption and does not dismiss; a horizontal swipe on it still steps. The `<img>` is the post's own `src` (no print, `decoding="async"`, not lazy) with `--ratio: width / height` inline, `aspect-ratio: var(--ratio)` and `width: min(100cqw, 100cqh × var(--ratio))`: it fills the area's width or height, never exceeds it and is never cropped, so its box is exactly the picture. Without dimensions (`data-sized` absent; the loader measures every figure and the lead and fails the build otherwise) the box is `100cqw × 100cqh` with `object-fit: contain`, which draws the same picture inside a box that fills the area, so a click on the letterbox counts as on the image.
  - **Caption toggle:** a click on the slide's `<img>` (`dialogClick` → `image`) that the swipe did not swallow flips `captionsHidden`, which sets `data-captions-hidden` on the dialog: every caption fades to `opacity: 0` over `--fade-duration`, then is `visibility: hidden`, so its links cannot be tapped. It starts shown on every open and carries across slides; the ×, Previous and Next are not affected. A click on the image never closes the viewer.
  - **Close:** the inward-corners glyph (`.button.close`, `aria-label="Close image viewer"`, the glyph-button style), top right inside the safe-area insets, focused after `showModal()`; Esc (the `cancel` event is default-prevented and runs the fade); a click whose target is not inside an `img`, `figcaption`, `button` or `a[href]` (the background around the image and caption; `dialogClick` in `dialogClick.ts`). Focus then returns to the opening figure's button. A click on a link inside the dialog (a caption link) closes it at once, with no fade, and unlocks `html` before the link's own navigation runs, so a same-page link (a `#video-<stem>@<clock>` deep link) scrolls the page to its target. No focus is returned to the opener in that case, though the browser's own dialog close still restores focus to the previously focused element.
- Drafts are only in `generateStaticParams` under `next dev`, and `dynamicParams = false` 404s every other slug, so a production build has no draft pages.
- `params` is typed by hand (`Promise<{ slug: string }>`): CI runs `tsc` before `next build`, when the generated `PageProps` global does not exist.
- The loader's `readdir`/`readFile` calls carry `turbopackIgnore`; without it `next build` traces the whole project into the server output. The route's trace still includes `content/posts` and `public/images` through the default paths.
- `<html lang>` is always `en` (`DEFAULT_LANG`) from the root layout; the post's `lang` is on `<article lang>`.

### Front page

`src/app/page.tsx` is a server component, prerendered static. It renders, styled by `src/app/page.module.scss` (class names below are the module's local names):

```html
<main class="front">
  <h1 class="visuallyHidden">{SITE_NAME}</h1>
  <ol class="index">                        <!-- only with posts; newest first -->
    <li><article class="entry" lang>
      <h2 class="headline"><a href="/<slug>">title</a></h2>
      <time class="dateline" datetime="YYYY-MM-DD">…</time>  <!-- formatPostDate in the post's lang -->
      <p class="summary">…</p>             <!-- only with a summary (getPostSummaries) -->
    </article></li>
  </ol>
  <p class="empty">No posts yet. Check back soon.</p>   <!-- only without posts -->
</main>
```

- The headline `next/link` is each entry's only link. The front page renders no images, so #9 has nothing to hook here.
- There is no visible nameplate or description; the `h1` is visually hidden.
- **Look:** `.front` is an inline-size container; widths use `cqi` against it. The list and the empty state are `min($column, 100cqi − 2 × $gutter)`, centred, one column. Entries have 1.75rem block padding and a `--rule` hairline between them. Headline Niconne 400 `clamp(1.875rem, 1.5rem + 1.4cqi, 2.5rem)`, never italic, no letter-spacing, no underline until hover, plus the `focus-outline` mixin; date in the `dateline` mixin; summary Caslon `clamp(1rem, 0.95rem + 0.3cqi, 1.125rem)` in `--ink-dim`. Empty state: Caslon italic 1.125rem in `--ink-dim`, centred. No transitions or animations.
- The page never uses the `post` class: `post.scss` is global and every rule in it is under `.post`.
- Drafts are listed only under `next dev`, so a production build without published posts shows the empty state.

## Feeds and discovery

Built from the loader at build time; every route handler is `force-static`. Under `next dev` the draft sample is included; a production build with no published posts ships an empty feed.

- **RSS:** `/feed.xml` (`src/app/feed.xml/route.ts`) serves `rssFeed(getPostSummaries())`: hand-written RSS 2.0 with `atom:link rel="self"`, no `lastBuildDate`, and per item `title`, `link`, a permalink `guid`, `pubDate` (midnight UTC of the post date), `dc:language`, and `description` (the summary) when there is one. Summaries only, no full text. Text is XML-escaped and the control characters XML 1.0 forbids (U+0000-0008, 000B, 000C, 000E-001F) are dropped.
- **Feed link in `<head>`:** a page's `alternates` replaces the layout's wholesale, so `FEED_ALTERNATES` (`src/feeds/feedAlternate.ts`) is set both by `pageMetadata` and by `siteMetadata` (for `not-found.tsx`, which has no `pageMetadata`).
- **Sitemap and robots:** native `sitemap.ts` and `robots.ts`, both `force-static`. `robots.ts` relies on `rules.other` (Next 16.3+), which writes `Content-Signal: ...` as-is after `Allow: /`.
- **Front page for agents:** `/llms.txt` and `/index.md` both return `siteSummary`. `next.config.ts` adds, for `/`, a `Link` header (`describedby` llms.txt and sitemap, `alternate` feed) and `Vary: Accept` (also on post paths). `src/proxy.ts` does the Accept negotiation: a header-regex rewrite cannot read q-values or ranking. Config and proxy changes need a `next dev` restart.
- **Posts as Markdown:** a request to `/<slug>` that prefers `text/markdown` is rewritten by the proxy to `/<slug>/index.md`, which serves `# title`, the standfirst, a date and URL line, and the post's source Markdown (root-relative image paths resolve against the request URL). The slug pattern has no `.`, so `/robots.txt`, `/llms.txt` and `/feed.xml` are never rewritten. A slug-shaped top-level route that is not a post must be listed in `NON_POST_ROUTES` (`feeds/negotiation.ts`; now `opengraph-image` and `admin`), or a Markdown request to it is rewritten and 404s. Drafts have no `index.md` outside `next dev`.
- **Share image:** every page built with `pageMetadata` has an `og:image`: its lead image, else `SHARE_IMAGE` (the bare `/opengraph-image` URL). The 404 page and any page without `pageMetadata` get it from the file convention. `twitter:card` is filled by Next (`summary_large_image` when there is an image).
- **Known issue:** `next start` drops `Vary: Accept` from the HTML response (the Markdown response keeps it). The recipe is jnaose `.agent-docs/ai-discoverability.md`.

### Custom block syntax and HTML hooks

```
:::figure wide left
![Alt text, with \] escaped](/images/<slug>/photo.jpg)
Caption with "quotes", *italic* and a [link](https://…).
:::

:::video wide start=0:58
https://media.jnao.se/videos/<slug>/<name>.mp4
![Poster alt text](/images/<slug>/<name>.jpg)
Caption with *inline* marks.
:::

:::pullquote
Pull quote text with *inline* marks.
:::

* * *

A sentence with a note.[^1] And another.[^source]

[^1]: The first note, on one line, with *inline* marks.

[^source]: https://example.com/
```

| Block | Markdown | HTML |
|---|---|---|
| Figure | `:::figure [size] [float]`, an image line, at most one caption line, a line that is exactly `:::` | `renderHTML`: `<figure class="figure" data-size data-float><img src alt width height loading="lazy"><figcaption>…</figcaption></figure>`; no `<figcaption>` without a caption. The published page renders `PostFigure` instead, with the print markup around the `<img>` (see Post page) |
| Video | `:::video [size] [float] [start=<clock>]`, the src line, a poster image line, at most one caption line, `:::` | `renderHTML`: `<figure class="figure" data-size data-float data-start><video src poster aria-label width height preload="none"></video><figcaption>…</figcaption></figure>`; no `controls`, no `data-start` at 0, no `aria-label` without an alt, no `<figcaption>` without a caption |
| PullQuote | `:::pullquote`, at most one line, `:::` | `<aside class="pull-quote"><p>…</p></aside>` |
| SectionBreak | any thematic break; written as `* * *` | `<hr class="section-break">` |
| FootnoteReference | `[^label]` in inline text | `<sup class="footnote-ref"><a href="#fn-N" id="fnref-N" aria-label="Footnote N">N</a></sup>` |
| Footnotes | a run of definitions, written one per line with a blank line between them | `<section class="footnotes" aria-label="Footnotes"><ol>…</ol></section>` |
| Footnote | `[^label]: text`, one line | `<li id="fn-N"><p>…</p><a class="footnote-backref" href="#fnref-N" aria-label="Back to reference N"></a></li>` (no text; the icon is a CSS mask on `.footnote-backref` in `post.scss`) |

- Figure attrs: `src`, `alt`, `size` (`column` \| `wide` \| `full`, default `column`), `float` (`none` \| `left` \| `right`, default `none`), `width`, `height`. Defaults are omitted from the open line; unknown words on it are ignored. `width`/`height` are never written to Markdown; they render on the `<img>` only when set.
- Figure and PullQuote content is `text*` with `bold`, `italic`, `link` and `code` marks (no hard breaks). Captions are inline Markdown and need no escaping of `"`. In the alt, `\` and `]` are backslash-escaped, and line breaks are written as a space.
- The image destination is `src`, or `<src>` when the src contains whitespace or parentheses. A src that is empty or contains `<`, `>` or a line break cannot be written.
- Writing a caption or pull quote whose Markdown spans more than one line throws.
- Every size × float pair parses.
- Video attrs: `src`, `poster`, `alt`, `size`, `float`, `start` (seconds, default 0), `width`, `height`; none rendered as attributes by Tiptap, `width`/`height` (from the poster) never written to Markdown. The open line takes the figure's words in any order plus `start=<clock>`, the grammar of `parseClock` (`src/lib/clock.ts`; `7`, `1:42`, `1:02:03`, `0:01.5`). The writer emits `size` unless `column`, `float` unless `none`, `start=<formatClock(start, 'floor')>` unless 0, in that order; `start=58` and `start=00:58` are written `start=0:58`.
- Video src line: exactly `MEDIA_ORIGIN/videos/<slug-shaped>/<slug-shaped>.mp4` and nothing else, a bare URL so `/<slug>/index.md` shows it; the writer throws for any other src. The poster line is a figure image line and is required; the file is checked by `measurePostImages`, not by the tokenizer. A block with the right shape but a `start=` word that does not parse (or a second one), or a src line outside the pattern, throws `UnsupportedMarkdownError` (`video start must be a time like 1:42: …`, `video src must be …`). A missing poster, a caption over one line or no closing `:::` makes the tokenizer return `undefined`, so the block is the `malformed or unknown block: ":::video …"` error. `start` is read to whole milliseconds, as it is written. Pasted published HTML (`parseHTML`) loses the `#t=` fragment from the src; `start` comes from `data-start`.
- Video id: `video-<file stem>` (`videoId`), no explicit-id syntax. Two videos in one post with the same id fail `parseMarkdown` with `video id "<id>" is used twice`. Deep-link fragment: `#video-<stem>` targets the video at its block's `start`; `#video-<stem>@<clock>` targets that time (same clock grammar). Without JS only the bare form scrolls; with JS `PlayableVideo` follows both (see Post page, Video).
- A `:::figure` or `:::pullquote` line ends a paragraph even with no blank line before it (`containerStart`).
- Footnote labels are one or more characters other than whitespace, `[` and `]`, written back exactly as read; writing any other label throws. Both footnote tokenizers run before marked's `def` and `reflink`, so `[^3]: https://…` is a note, not a link reference definition. A definition line, indented at most three spaces, ends a paragraph with no blank line before it. A definition's text runs to the next blank line, definition or line that starts another block (heading, `:::`, `[label]:`, quote, list item, rule); `[^a](url)` is a link with the text `^a`, not a reference. Labels compare case-insensitively when matching, numbering and checking duplicates, and each is written as read. Rendering a reference or note with no `number` throws. Text `[^1]` is written `\[^1\]` and reads back as text. `Footnote` has no group and is valid only inside `Footnotes`; its content is `text*` with `bold`, `italic`, `link` and `code` marks, and writing one whose Markdown spans more than one line throws. A bare URL in a note is autolinked, as in a paragraph, and written as `[url](url)`.
- Footnote attrs: `label` and `number` on both `FootnoteReference` and `Footnote`, neither rendered as an attribute. `number` (N above) is filled by `numberFootnotes` at parse, by order of first reference, and never written to Markdown; ids come from it, never from the label. Notes are sorted into reference order, so the writer emits definitions in that order and the `<ol>`'s numbering equals `number`.

## Admin

`/admin` is the owner's local editor surface. It exists only under `next dev` and writes into the repo; production has no admin route and no admin code.

- **Layer 1, dev-only files:** every admin route file is named `page.dev.tsx` or `route.dev.ts`. `next.config.ts` adds `dev.tsx` and `dev.ts` to `pageExtensions` only when `phase === PHASE_DEVELOPMENT_SERVER`; Next matches app special files as `(page|route).<extension>`, so `page.dev.tsx` is a route only while `dev.tsx` is listed. Admin modules live in `src/admin/` and are imported only by those files. A new admin route is a `*.dev.ts(x)` file; plain `page.tsx`/`route.ts` under `src/app/admin/` would ship.
- **Layer 2, the gate** (`src/admin/gate.ts`; it checks client-sent headers, see below), the first call in every admin page (`await guardAdminPage()`) and handler (`const denied = guardAdminRequest(request); if (denied) return denied`):
  - `NODE_ENV !== 'development'` → 404;
  - a `Host` other than `localhost`, `127.0.0.1` or `[::1]` (optional `:port`, exact, lowercase) → 403 from handlers, 404 from pages;
  - any method but GET and HEAD needs `Origin` exactly `http://<Host>`, else 403. A same-origin browser `fetch` sends it; curl needs `-H 'Origin: http://localhost:3000'`.
  - **What it blocks:** browsers on other devices (they send the LAN address as `Host`), cross-site requests from pages open in the owner's browser (their `Origin` differs), and DNS rebinding (`Host` is the attacker's name).
  - **What it does not block (accepted risk, owner decision on #10):** `next dev` listens on all interfaces, and `Host` and `Origin` are client-sent headers. A non-browser client on the LAN (curl, a script) can send `Host: localhost:3000` and `Origin: http://localhost:3000` to `<LAN address>:3000` and pass the gate while `next dev` runs. Anyone with repo access can already publish posts.
- **Layer 3:** Vercel's filesystem is read-only.
- The gate is in the handlers and never in `src/proxy.ts`: the proxy clones and truncates the body of every request its matcher matches at 10 MB (`experimental.proxyClientMaxBodySize`). `/admin` matches the matcher (and `NON_POST_ROUTES` keeps it from Markdown negotiation); `/admin/api/…` does not, and must not.
- **Endpoints** (JSON; every error is `{ error }` in user-facing copy; 404/403 from the gate come first):

  | Route | Method | Body | Result |
  |---|---|---|---|
  | `/admin/api/posts` | POST | `{ title }` | 201 `{ slug }`; 400 for no usable slug; 409 when the file exists; 415 for a non-JSON content-type |
  | `/admin/api/posts/<slug>` | PUT | `{ meta, markdown }` | 204; 400 with the build's validation message; 404 for an invalid or unknown slug; 415 for a non-JSON content-type |
  | `/admin/api/posts/<slug>/videos?name=<file name>` | POST | the original's raw bytes | 200 `application/x-ndjson` (below); before the body is read, in order: 404 for an invalid or unknown slug, 411 without a whole-number `Content-Length`, 413 over 4 GiB, 503 when an R2 variable is missing (the copy names them), 409 while another clip publishes; 413 also when more than 4 GiB arrives, 400 for a body that breaks off |
| `/admin/api/posts/<slug>/videos/poster` | POST | `{ src, at }` | 200 `{ poster }`; 400 for a `src` that `videoId` rejects (only `MEDIA_ORIGIN/videos/<slug>/<stem>.mp4` reaches ffmpeg), a `src` of another post's clip (its frame would replace this post's poster of the same stem), or an `at` that is not a finite number ≥ 0; 404 for an invalid or unknown slug; 415 for a non-JSON content-type; 502 with `videoErrorCopy(…, 'poster')` when the frame cannot be made |
| `/admin/api/posts/<slug>/images` | POST | multipart `file` | 201 `{ src, width, height }`; 400 without a file; 404 for an invalid or unknown slug; 411 without a whole-number `Content-Length`; 413 when it is over 40 MB (both before the body is read; Node reads exactly `Content-Length` bytes of body); 415 for anything sharp does not read as JPEG, PNG or WebP |

- **Video insert:** the route streams the body into `mkdtemp(os.tmpdir())/original` (`receiveVideo`; memory stays flat) and runs `publishVideo({ input, slug, name: videoStem(?name), hint: INSERT_HINT ('Insert a clip longer than a second.'), onStep, onProgress })`. The reply, `Cache-Control: no-cache, no-transform`, is one JSON object per line: `{"step":"poster"|"encode"|"upload"}`, `{"progress":0.42}` (only when the whole percent changes), then `{"video":{src,poster,width,height}}` or `{"error":"<copy>"}`. The temp directory is removed and the busy flag cleared whatever the outcome. The publish runs to its end when the client goes away (no abort path), so the clip is still uploaded and its poster written. `videoErrorCopy` turns `src/video` errors into author copy, matched by `name` (`HdrVideoError`, `CommandError` plus the command at the start of its message), a spawn `ENOENT` `path` (ffmpeg, ffprobe, aws) and message prefixes (`Missing environment variable`, `The file has no video stream`, the poster frame errors: on insert `No frame at` means the clip is too short and an ffmpeg exit failure gets the encode copy, and publishVideo's post-upload poster failures, `The video is uploaded to <url>, but`, which become editor copy naming the URL and asking for the clip to be inserted again, never a `pnpm video` command); any other message passes through. The 413 copy is built from `MAX_VIDEO_BYTES`.
- **Poster frame:** the poster route runs `replacePoster({ input: src, slug, stem, atSeconds: at, hint: 'Pick an earlier poster time.' })`: ffprobe and ffmpeg read the published MP4 over https (Range requests), so no original is needed, for clips `pnpm video` published too. The frame goes to the post's own `public/images/<slug>/<stem>.jpg` at the video's size, replacing the file there.
- **createPost** writes `serializePostFile({ slug, title (trimmed), date: today (local), lang: en, draft: true }, '')` with the `wx` flag: an existing post is never overwritten (409), and a colliding title is never suffixed.
- **savePost** runs the build's checks on the untrusted input: `serializePostFile({ ...meta, slug }, markdown)` (keys other than the frontmatter's are dropped), `parsePostFile`, `parseMarkdown`, `measurePostImages`; plus `draft` must be a boolean when present (`serializePostFile` writes any truthy `draft` as `true`). The file must already exist. It writes the canonical `serializePostFile(parsed)` to `.<slug>.<uuid>.tmp` in `content/posts` and renames it over the post. Paths are built only from a slug that passes `isValidSlug`.
- **saveUpload** (`sharp`, an exact devDependency at the version Next resolves): `.rotate()` (bakes in EXIF orientation), `.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })`, re-encoded in its own format (JPEG q85 mozjpeg, WebP q85, PNG defaults). sharp writes no EXIF (GPS included) unless `keepExif`/`withExif`/`withMetadata` is called; `images.test.ts` checks it. The file name is `slugify` of the upload's stem (no reserved-word check, so `admin.png` stays `admin`), else `image`, plus `.jpg`/`.png`/`.webp` from the decoded format; written with `wx` into `public/images/<slug>/`, trying `-2`, `-3` … after EEXIST. The returned size is for the editor only; the loader measures images at build time and nothing goes into frontmatter.
- `params` in admin routes is typed by hand: `RouteContext<'/admin/…'>` never exists in a production typegen.
- **Build-verified** (Next 16.5.0, Turbopack, 2026-12-05, Task #75): a production build lists no admin route, has nothing under `.next/server/app/admin`, no `/admin` key in either app paths manifest, and no admin string outside `.next/cache/.tsbuildinfo` (the type check's file list). `next start` answers 404 for GET `/admin` (also with `Accept: text/markdown`), GET and POST `/admin/api/posts`, and PUT `/admin/api/posts/sample`. A multipart POST to `/admin/api/posts/sample/images` gets 409 "Server Action unavailable", as a multipart POST to any path (`/` included) does: Next treats it as a Server Action call. CI's `check-no-admin-route.sh` fails when `page.dev.tsx` is renamed `page.tsx` and passes with a `/administrivia` route; that regressed build still answers 404 for `/admin` through the gate.
- Only one `next dev` runs per checkout (`.next/dev` lock), so probing a second dev server needs another worktree.

### Editor

`/admin/<slug>` (`src/app/admin/[slug]/page.dev.tsx`) edits a post in place, under `next dev` only. The page runs the gate, loads `getPost(slug, { includeDrafts: true })` (the parsed `doc`, footnotes numbered, figure sizes measured) and renders `PostEditor` (`src/admin/editor/`). A post slugged `api` cannot be edited: `/admin/api` is the API folder.

- **Markup:** `PostEditor` renders the Post page's markup: `main > article.post[lang]` with the header, the lead `PostFigure lead`, and Tiptap's `EditorContent`, whose ProseMirror root carries `post-body` (`editorProps.attributes`). `post.scss` applies unchanged; EditorContent's wrapper `div` sits between `.post` and `.post-body`, which no post.scss selector crosses with `>`. Editor-only rules live in `Editor.module.scss` on `main`, never in post.scss.
- **Editor:** `useEditor({ immediatelyRender: false })`, so the server renders the header and lead and an empty body. `doc` is passed as content only when it has children: ProseMirror rejects `{ type: 'doc', content: [] }`. `next dev`'s Strict Mode creates and destroys the editor twice on load.
- **Extensions:** `editorExtensions` is `postExtensions` plus editor-only extensions; the schema is the shared one, so whatever the editor holds is what the parser and renderer accept. StarterKit's editor-view plugins (TrailingNode, UndoRedo, Dropcursor, Gapcursor, ListKeymap) come with `postExtensions`; TrailingNode has `notAfter: ['footnotes']`, so no paragraph is appended after the notes. Placeholder shows "Start writing…" in an empty body.
- **CSS:** `@tiptap/core` injects `.ProseMirror` rules that turn ligatures off and set `white-space: break-spaces`; `Editor.module.scss` restores `font-variant-ligatures` and `font-feature-settings` to `normal`, removes the root's focus outline, and draws the gap cursor in `--ink`.
- **Frontmatter fields:**

  | Field | Where | Control |
  |---|---|---|
  | `title` | the `h1` | `PlainEditable`, placeholder "Headline"; Enter moves focus to the standfirst |
  | `standfirst` | `p.standfirst` | `PlainEditable`, placeholder "Standfirst" (the published page omits an empty one); Enter moves focus to the start of the body; blank is saved as no key |
  | `date` | `label.dateline` | the live `datelineText(date, lang)` and a hidden `<input type="date">`; a click, Enter or Space calls `showPicker()`; `:focus-within` draws the focus outline |
  | `lang` | Post settings | text field; updates `<article lang>` and the dateline live; an invalid tag is reported by the save's 400 |
  | `draft` | Post settings | checkbox |
  | `image.src` | Post settings, Lead image | Choose… (no image) or Replace…: one file through `uploadOne`; the returned `width`/`height` stay in state for layout and `saveMeta` drops them; choosing or replacing gives an empty `alt` and no `caption` (`replacedLeadImage`) and focuses the Alt text field; the lead caption's `PlainEditable` is keyed by `src`, so it empties; Remove deletes the key |
  | `image.alt` | Post settings, Lead image | text field |
  | `image.caption` | the lead's `figcaption` | a `PlainEditable` span passed as `PostFigure`'s caption, placeholder "Add a caption"; a blank caption saves as no key |

  `PlainEditable` writes `singleLine(innerText)` into `meta` on every `input` event and never re-renders its text, so the caret is never reset. Its placeholder is `::before` with `content: attr(data-placeholder)` at reduced opacity, shown while `data-empty` is set.
- **Formatting controls** (`FormatTools`, the bar's first group; each an `aria-pressed` button with `aria-label` and `title`, the section break an insert with no pressed state; active and disabled states from `useEditorState` over `editor.isActive` and `editor.can()`):

  | Control | Command | Shortcut / input rule |
  |---|---|---|
  | Bold, Italic | `toggleBold`, `toggleItalic` | Mod-B, Mod-I; `**…**`, `*…*` |
  | Link | opens a URL field in the bar, prefilled from the link's `href`; Enter: `extendMarkRange('link')` then `setLink`, or `unsetLink` for an empty value; Escape or blur closes it | Mod-K (an editor-only `linkShortcut` extension in `PostEditor`) |
  | H2, H3 | `toggleHeading` | `## `, `### ` (`# ` stays text: the input rules start at the lowest level, 2) |
  | Quote, Bullet list, Numbered list | `toggleBlockquote`, `toggleBulletList`, `toggleOrderedList` | `> `, `- `, `1. ` |
  | Pull quote | `setNode('pullQuote')`, back with `setNode('paragraph')` | none |
  | Section break | `insertSectionBreak`: the caret goes to the textblock after it (a paragraph is added when none follows) | none |

  Block controls (headings, quote, lists, pull quote) are disabled inside `FIXED_BLOCKS` (figure and video captions, and notes). Pull quote is also disabled where `setNode` would drop content PullQuote cannot hold (a hard break or a footnote reference) and in list items. Section break is disabled inside figure and video captions, pull quotes and notes. Bar buttons call `preventDefault` on `mousedown`, so a click leaves focus and the selection in the editor; Tiptap's `focus()` command focuses the view in the next animation frame. Enter in a pull quote or a video caption moves the caret to an empty paragraph after it (`exitBlock`).
  `blockGuardPlugin` (`blockGuard.ts`, the editor-only `BlockGuard` extension, priority 1001) drops any transaction with a `ReplaceAroundStep` that changes the type of a figure, video, pull quote or note (`setBlockType`: Mod-Alt-0…3, `## `) or moves one into another parent (`wrapIn`, lists, `> `, `- `), unless the transaction carries the `ALLOW_BLOCK_CHANGE` meta, which the Pull quote button sets, or is an undo or redo (`isHistoryTransaction` from `@tiptap/pm/history`, the same module StarterKit's UndoRedo uses). Deletions and same-type `setNodeMarkup` pass. A space typed inside one of those blocks is inserted by its `handleTextInput`, ahead of every input rule, so a block input rule never consumes it.
- **Figures** (Story D1: the editor shows the print). The editor Figure (`Figure.extend` in `editorExtensions.ts`; `src/posts/nodes/figure.ts` is unchanged) renders `FigureView` with `ReactNodeViewRenderer(FigureView, { as: 'figure', className: 'figure', attrs: data-size and data-float, stopEvent })`. Its element is `figure.node-figure.figure.react-renderer[data-size][data-float]` > `div[data-node-view-wrapper]` > the print block and `figcaption` > ProseMirror's content `div`; post.scss's descendant selectors apply unchanged. `PrintedImage` gets the props `render.ts` passes (src, alt, width, height, `loading="lazy"`) and is memoised, so typing a caption does not re-render the print.
  - **Events:** `@tiptap/core`'s default `stopEvent` stops an event only when its target itself is an input, button, select, textarea or contenteditable, so a click on the `<img>` inside the print's button would reach ProseMirror. `stopPrintEvents` returns true for every event but `drag*` and `drop` whose target is inside `[data-figure-print]`: a click toggles the print and never selects the figure. A figure is selected from its caption or with the arrow keys. The masthead print switch turns every print off, in the editor as on the site.
  - **Caption:** an empty caption is collapsed (height 0) unless the figure is node-selected or holds the caret (`selected || selectionInside`), when it shows "Add a caption" (`data-caption-empty`, `data-caption-active`). A node-selected figure has a 2px `--ink` outline.
  - **Keys** (priority 1000, ahead of StarterKit's keymap): Enter in a caption moves the caret to an empty paragraph after the figure (`exitBlock`). Backspace at the start of a caption, or of the textblock after a figure, node-selects the figure (an empty paragraph there is removed first); Delete at the end of the textblock before a figure does the same; a second press deletes the selected figure. Delete at the end of a caption does nothing. No key joins a caption into another block.
  - **Bar controls** (`FigureTools`, while `figureAt` finds a node-selected figure or one holding the caret): Column, Wide, Full; No float, Float left, Float right (hidden for full; choosing full sets float `none`); an Alt text field that writes the attribute on every keystroke; Remove.
- **Videos:** the editor Video (`Video.extend` in `editorExtensions.ts`, with the shared `video.ts` node as its base) renders `VideoView` with `ReactNodeViewRenderer(VideoView, { as: 'figure', className: 'figure', attrs: data-size and data-float, stopEvent: stopPrintEvents })`: the poster's memoised `PrintedImage` (src `poster`, alt, width, height, `loading="lazy"`; no `children`, no `clean`, no play mark) in a `contenteditable=false` `[data-figure-print]` block, as a figure's, above an always-present `NodeViewContent` figcaption with the figure's caption placeholder rules, so a video with no caption can be given one. A video without a poster (pasted published HTML can lack one) shows `NO_POSTER` in a `p.noPoster` box (16:9, `--rule` border) in place of the print: "This video has no poster. Type a poster time in the bar, then choose Set poster."; Set poster then fills `poster` through `setVideoPoster`. The editor loads the MP4 only for a poster frame preview. A click on the poster toggles its print and never selects the video. Video is in `FIXED_BLOCKS`, `GUARDED_BLOCKS`, `NO_INSERT_IN` (`FormatTools.tsx`) and `NO_REFERENCES_IN` (`FootnoteButton.tsx`). Keys (priority 1000): Enter in the caption exits (`exitBlock`); Backspace and Delete, and every key `@tiptap/core`'s keymap sends to joinBackward and joinForward (Mod-, Shift-, Alt-Backspace, Ctrl-h, Mod-, Alt-Delete, Ctrl-d, Alt-d, Ctrl-Alt-Backspace), come from the editor-only `CaptionKeys` extension (`figureBackspace`/`figureDelete`, registered once for figures and videos), which treat figure and video alike (`CAPTIONED` in `figureCommands.ts`): at the start of a caption or of the textblock after a video, Backspace node-selects the video; at the end of the textblock before one, Delete does; Delete at the end of a caption does nothing.
  - **Poster frame:** the video group adds a **Poster time** field (`m:ss`, placeholder `0:01`, `aria-invalid` while it does not parse) and a **Set poster** button, enabled while `canSetPoster` (the text parses, is not blank, and no poster request runs); Enter in the field presses it. While the field holds a time that parses, it is the video's `posterPreview` entry, and `VideoView` lays `PosterFramePreview` over the poster (inside the print block's `div.videoPrint`, `pointer-events: none`): the published MP4 seeked to that time, shown with the line "Preview at m:ss. Choose Set poster to keep it." only while it shows that frame (hidden again while a new time is sought), or "Couldn't load the video for a preview. Check your connection, or set the poster without one." after a load error; the entry clears when the text stops parsing, when the field unmounts (the video is no longer selected) and after a successful Set poster, unless the author has typed another time since (`clearIf`). The poster route is unchanged. Set poster calls `useVideoUpload`'s `setPoster(src, at)` (`requestPoster`, POST `/admin/api/posts/<slug>/videos/poster`, see Admin): the status line reads "Making the poster for <file>…" and a failure "<file>: <copy>" in the alert line. On success `posterVersions.bump(poster)`, so every `VideoView` showing that poster (`useSyncExternalStore`) appends `?v=<n>` to its print's src; the version never enters node attrs or the Markdown. When the returned path differs from a block's `poster` (a hand-written block pointing elsewhere), `setVideoPoster` points every block with that src at it.
  - **Bar controls:** `figureAt` finds videos too, so `FigureTools` shows the figure group for a selected video (legend "Video"): size, float with the same rules, Alt text, Remove, plus a **Start** field (`aria-label` "Start time", placeholder `0:00`) showing `clockFieldText(start)`. Enter or blur writes `readClockField(text)` with `setFigureAttrs` (blank is 0); text that does not parse is `aria-invalid` and is not written; nothing is written per keystroke. The field is keyed by the video's src (unique in a post: `assertVideoIds`) and start, so it resets when either changes and survives edits elsewhere.
- **Inserting figures:** three entry points, each calling `insertFiles(files, pos)`: the bar's Image button (a hidden `<input type="file" accept="image/jpeg,image/png,image/webp" multiple>`; at the selection), `editorProps.handleDrop` (files dropped on the body, at `view.posAtCoords` of the drop) and `editorProps.handlePaste` (pasted files, at the selection, only when the clipboard carries no `text/plain` or `text/html`: `pastedFiles`). A drop or paste without files, or a drag moved within the editor, falls through to ProseMirror. Dropped and pasted `video/*` files go to the video queue (Inserting videos); the rest are not filtered by type, and the server answers 415 for anything but JPEG, PNG and WebP. Files upload one after another through `uploadImage` (POST `/admin/api/posts/<slug>/images`); the insertion point is mapped through every transaction while they run (`editor.on('transaction')`). They go through `createUploadQueue` (`uploadQueue.ts`): files dropped or pasted while an upload runs wait their turn, each batch at its own position, mapped the same way. When the queue empties, the editor is refocused only if it had focus when the queue started and focus has not moved to another element since (`shouldRefocus`). Each figure goes in at `figureSlot`: between top-level blocks (before the block when the position is at its start, else after it), before `footnotes`, or in place of an empty top-level paragraph, never inside a list or a caption; it gets `alt: ''` and the returned `width`/`height` (layout only) and is node-selected, so the bar's Alt text field is in view. The status line reads "Uploading <name>…"; a failure shows "<name>: <server copy>" in the alert line until the next upload or save.
- **Inserting videos:** the bar's Video button (a hidden `<input type="file" accept="video/*" multiple>`, disabled while a clip publishes; at the selection), and drop and paste: `handleDrop` and `handlePaste` pass their files through `splitVideos`, so `video/*` files (and files with no MIME type but a video extension) go to `useVideoUpload`'s queue and every other file to the image queue, at the same position. Clips publish one at a time through `uploadVideo` (POST `/admin/api/posts/<slug>/videos`, see Admin), sharing the image queue's wiring (`useUploadQueue`: position mapping, refocus). Each goes in at `figureSlot` as a video block with `alt: ''`, the returned `src`, `poster`, `width`, `height` and the default size, float and start; it saves as the canonical `:::video` block. A clip can finish minutes later, so `insertVideo` never replaces a block (it goes before an empty paragraph there), never takes the selection and never scrolls: the author's selection is mapped past it. The status line reads "Sending <name>…" until the first event, "Encoding <name>…" then "Encoding <name>… 42%", then "Uploading <name>…"; a clip's status wins over an image's. A failure shows "<name>: <server copy>" in the alert line until the next insert or save; with both an image and a video error set, the most recent shows (`nextUploadErrors`). While a clip publishes, leaving warns; the link-click prompt says the clip will still finish uploading but won't be in the post: the server publishes it to the end either way.
- **Footnotes:** `footnotePlugin` (`footnoteRules.ts`, registered by the editor-only `FootnoteRules` extension) runs `footnoteFix` in `appendTransaction` after every doc change. `FootnoteReference.renderHTML` and `Footnote.renderHTML` throw without a `number`, so numbering happens in the dispatch that creates a reference, before the view renders. Its rules, a function of the ProseMirror doc (labels compared with `fold` from `src/posts/footnotes.ts`):
  - references and notes are numbered from 1 in order of first reference, as `numberFootnotes` does, with the notes in that order;
  - a duplicate reference (a pasted copy) gets the smallest unused integer label and a copy of its note's text;
  - a reference with no note gets an empty note (an empty note fails the save with the build's "is empty" message);
  - a note whose reference is gone stays, after the referenced notes and numbered on from them, until a reference with its label returns (it is then that reference's note) or the post is saved: `toMarkdown` writes only notes that a reference points to, and no `footnotes` block when none is left;
  - there is one `footnotes` block, the doc's last child: anything that lands after it, or a second block, makes the plugin rebuild it at the end;
  - a reference loses any link mark.
  When the block is already last and its notes are in the wanted order, only numbers change (`setNodeMarkup`), so the caret in a note stays put; otherwise the block is rebuilt. The appended transaction joins the user's undo step, so undoing a deleted reference restores its note.
  The bar's Footnote button runs `insertFootnote`: a reference with the smallest unused integer label at the selection's end, its empty note inserted at its place in reference order (or a new `footnotes` block at the end), and the caret in that note. It is disabled inside a link, a caption, a pull quote or a note. In a note, Enter does nothing, nor do Backspace at its start and Delete at its end (`noteKeyBlocked`, on the editor-only Footnote, priority 1000); a note is removed by deleting its reference.
- **Lead image:** rendered as on the published page, `PostFigure lead` between the header and the body; every print prints in from paper, so a new or replaced lead does too.
- **Saving:** Save or Cmd-S/Ctrl-S (a `keydown` on `window`, default prevented) runs `buildSave(meta, editor.getJSON())`: `saveMeta` (no `slug`, `image` without `width`/`height` and without a blank `caption`, no `standfirst` when blank) and `toMarkdown` (empty top-level paragraphs and notes with no reference dropped, then `serializeMarkdown`). A writer error (an empty `src`, a line break in a caption) is shown without a request. `submitPost` PUTs `{ meta, markdown }` to `/admin/api/posts/<slug>`; a 400 carries the build's validation message. After a successful save `useSave` calls `router.refresh()`, which re-renders the page's server component from the saved file and clears the client cache for the route; the editor's state and the client components' `useState` are kept. Save is disabled while nothing is dirty (on load and after a save) and while a save runs, outlined in `--rule` with `--ink-dim` text; Cmd-S on a clean post does nothing. The status line reads "Unsaved changes", "Saving…" or "Saved"; an error shows in the bar's `role="alert"` line until the next save. Saving `sample` with no edits leaves the file byte-identical (`toMarkdown.test.ts`).
- **Dirty state:** the JSON of `buildSave`'s `{ meta, markdown }` differs from the last saved one. The baseline is the editor's first state, so TrailingNode's appended paragraph and default attrs never count.
- **Leaving:** while dirty or while a clip publishes, `beforeunload` asks the browser to warn, and a capture-phase `click` listener on `window` asks `confirm(leavePrompt(…))` before a link click that `navigatesAway` (same origin, another path or query, current tab, no modifier, primary button; links inside the contenteditable body are ignored). The browser back button and Next client navigations not started by a link click are not guarded.
- **Layout:** the bar is `position: fixed` at the bottom, outside `article.post`, on `--paper` above a `--rule` hairline, its content on the wide measure. Nothing in it scrolls sideways: the row wraps (the tools take at least 20rem, so status, settings and Save drop to a new row below them when narrower), the tools wrap group by group (formatting, insert, figure; each group `flex: 0 0 auto`, so it moves to a new row whole, and wraps inside only when wider than the bar), and the figure group's alt field is at most the bar's width. A `ResizeObserver` writes the bar's height to `--editor-bar-height` on `<html>`, and `main` pads its end by it, at any number of rows. It also calls `onHeight`, and `PostEditor` sets ProseMirror's `scrollMargin`/`scrollThreshold` to `scrollMargin(height)` with `view.setProps`: 64px above the caret and the bar's height plus 32px below it (96px until the first report).
- A headless `new Editor({ element: null })` registers no ProseMirror plugins, and building the extension list's plugins outside a browser throws (no `window`), so editor plugins are tested standalone with `EditorState.create` over `getSchema(editorExtensions)`.

## Video

`pnpm video <original> <slug> <name> [--poster m:ss]` encodes an original, uploads it to Cloudflare R2 and writes its JPEG poster. `pnpm video poster <original> <slug> <stem> <m:ss>` writes the poster (replacing one that exists; the directory is created when missing) with no encode or upload. Both need `content/posts/<slug>.md`; `<slug>` and `<name>`/`<stem>` pass `isValidSlug`. The script is `node --env-file-if-exists=.env.local --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/video.ts`.

- **Import rule:** Node 26 runs `.ts` only with explicit extensions, with no `@/` aliases. `src/video/*` imports only `node:*`, each other, `src/lib/clock.ts`, `src/posts/postFile.ts` and `src/constants.ts`, all by `.ts` path (`allowImportingTsExtensions` in `tsconfig.json`). Only `scripts/video.ts` and the admin video routes (`src/app/admin/api/posts/[slug]/videos/route.dev.ts` and `…/videos/poster/route.dev.ts`) import `src/video/`; `src/admin/` never does. No production bundle contains it.
- **Encode** (`encode.ts`): `ffprobe` then `ffmpeg` through `spawn`, argv arrays, no shell. `-map 0:V:0 -map 0:a:0?` (`V` skips attached cover art, as `parseProbe` does), `-map_metadata -1 -map_chapters -1`, libx264 preset slow CRF 23 High yuv420p, `-maxrate` the lower of 5 Mbit/s (output short edge over 720) or 3 Mbit/s and the source video bitrate, `-bufsize` twice that, AAC 128k stereo, `+faststart`. `outputSize`: short edge at most 1080, long edge at most 1920, both even; the size uses the rotated source size. HDR input (`smpte2084`, `arib-std-b67`) throws `HdrVideoError`. Progress is `-progress pipe:1` `out_time_us` over the duration.
- **Poster:** one frame at `--poster` (default 1 s) at the video's exact output size, `-q:v 2`, no metadata, written with `wx` to `public/images/<slug>/<stem>.jpg`.
- **Names:** the stem is `<name>`, then `<name>-2`, `-3` …; taken means a local poster or a remote object exists. Order: probe (HDR and a poster time at or past the duration are refused here, before any work), poster frame into a temp directory, encode, check the poster path is still free, upload, then write the poster with `wx`. Nothing enters the repo before the upload ends, so an interrupted or failed run leaves no poster and no empty directory; a failure writing the poster after the upload leaves the object in R2 and throws a message with its URL. A poster path that appeared meanwhile (EEXIST) is left alone and the message says to run `pnpm video` again, which picks the next free name; any other failure (full disk, permissions) removes the partial poster file and the message gives the `pnpm video poster` command, with the poster time as given, that writes it. The error carries the original as `cause`. `writePoster` fails on a non-zero ffmpeg exit with the last lines of its stderr.
- **Bucket:** key `videos/<slug>/<stem>.mp4`, `Content-Type: video/mp4`, `Cache-Control: public, max-age=31536000, immutable`. The URL is `MEDIA_ORIGIN` (`https://media.jnao.se`) + `/` + key, and goes into Markdown as is.
- **Variables** (names only; in `.env.local`, which `next dev` also loads): `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. A missing one is reported by name before ffmpeg starts.
- **aws CLI:** `aws s3 cp` and `aws s3api head-object` with `--endpoint-url https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com --region auto`. The child's environment (`awsEnv`) has no inherited `AWS_*` variable; it gets the R2 key pair as `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`, `AWS_REGION` and `AWS_DEFAULT_REGION` `auto`, `AWS_CONFIG_FILE` and `AWS_SHARED_CREDENTIALS_FILE` `/dev/null`, and `AWS_REQUEST_CHECKSUM_CALCULATION` and `AWS_RESPONSE_CHECKSUM_VALIDATION` `when_required`. Nothing reads `~/.aws`. Whether R2 needs the two checksum settings is unverified until a live upload.
- **Tests:** `encode.test.ts` runs its ffmpeg block only when `ffmpeg` and `ffprobe` are on PATH (CI has neither). The HDR fixture is made with `-vf setparams=color_trc=arib-std-b67`; ffmpeg 9.0.2 does not keep `-color_trc` on a lavfi source.

Tests: `pnpm test` (Vitest, Node environment, `src/**/*.test.ts`; pure logic only, no DOM). Lint: `pnpm lint` (`biome check`: lint, format, import order; includes the `next` and `react` rule domains). Biome does not type-check; `pnpm exec tsc --noEmit` does.
