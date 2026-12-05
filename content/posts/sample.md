---
title: A sample post with every block
standfirst: A draft that exercises every block the blog can render, from headings and lists to figures, pull quotes and section breaks.
date: 2026-12-04
draft: true
image:
  src: /images/sample/forest.jpg
  alt: Silhouetted pine trees against an orange and violet sunset sky
  caption: Pines at dusk, "just as the light went".
---

This is a sample post. It is a **draft**, so it renders under `next dev` and is left out of production builds. It uses *every* block type, and links to [the Tiptap documentation](https://tiptap.dev/docs).

## A second-level heading

A paragraph with a hard break  
after the first line.

:::figure
![A fireweed stem silhouetted against a pink sunset, pines blurred behind](/images/sample/fireweed.jpg)
A column figure, the default size, with no float.
:::

### A third-level heading

> A blockquote holds quoted prose from somewhere else.

- A bullet list item
- Another, with **bold** text

1. An ordered list item
2. And a second one

:::figure wide left
![Black and white silhouettes of four hikers on a hilltop beside a tall post, under a white sky](/images/sample/bg.jpg)
Wide, floated left: a caption with "quotes" and *italic*.
:::

On a wide screen, a floated figure sticks out past the edge of the column and the text wraps beside it. On a phone, the same figure sits at column width between paragraphs, like any other.

The hikers reached the top just as the cloud lifted. One sat down by the post, one bent over the rocks looking for something dropped on the way up, and the other two stood looking out at a view that was, for the moment, still mostly white.

Nobody said much. The wind did most of the talking, and it had been saying the same thing since the tree line.

:::figure right
![Silhouetted pine trees against a sunset sky](/images/sample/forest.jpg)
A column figure floated right.
:::

A column-sized figure can float too, to either side. It takes a smaller share of the column than a wide one, so more of the text runs beside it.[^float]

By the time the light went orange, the pines along the ridge had turned into a single black edge. Each tree only came back as a shape of its own where the sky behind it was brightest.

:::pullquote
A pull quote repeats a line from the post, with *inline* marks.
:::

* * *

:::figure full right
![Silhouetted pine trees against a sunset sky](/images/sample/forest.jpg)
Full width runs edge to edge and ignores its float.
:::

:::figure
![A fireweed stem against a pink sunset sky](/images/sample/fireweed.jpg)
:::

:::video wide start=1:07
https://media.jnao.se/videos/santa-teresa/punka.mp4
![Two people changing a tyre on a blue jeep with a surfboard on its roof, seen from gravel level](/images/santa-teresa/punka.jpg)
A video, wide, starting at 1:07: a caption with *italic*.
:::

Jump to the video by [a time before its start](#video-punka@0:20) or [its start](#video-punka).

The last paragraph closes the sample.

[^float]: A footnote. The number in the text links here, and the arrow links back to it.
