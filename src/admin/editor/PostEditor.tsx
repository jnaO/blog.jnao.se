'use client'

import { Extension, type JSONContent } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'
import { PostFigure } from '@/posts/PostFigure'
import type { PostImage, PostMeta } from '@/posts/postFile'
import styles from './Editor.module.scss'
import { EditorBar, scrollMargin } from './EditorBar'
import { editorExtensions } from './editorExtensions'
import { FigureTools } from './FigureTools'
import { FootnoteButton } from './FootnoteButton'
import { FormatTools } from './FormatTools'
import { pastedFiles, splitVideos } from './figureInsert'
import { InsertTools } from './InsertTools'
import { LeadImageControls } from './LeadImageControls'
import { PlainEditable } from './PlainEditable'
import { PostHeader } from './PostHeader'
import { PostSettings } from './PostSettings'
import {
  nextUploadErrors,
  type UploadErrors,
  uploadStatusText
} from './uploadStatus'
import { useImageUpload } from './useImageUpload'
import { useSave } from './useSave'
import { useVideoUpload } from './useVideoUpload'

const SCROLL_MARGIN = scrollMargin(64)

type Props = {
  slug: string
  meta: PostMeta
  doc: JSONContent
}

// The post page's markup (src/app/[slug]/page.tsx) with the body as a Tiptap editor.
export function PostEditor({
  slug,
  meta: initialMeta,
  doc
}: Props) {
  const [meta, setMeta] = useState(initialMeta)
  const update = useCallback(
    (patch: Partial<PostMeta>) =>
      setMeta((current) => ({ ...current, ...patch })),
    []
  )
  const updateImage = useCallback(
    (
      change: (image?: PostImage) => PostImage | undefined
    ) =>
      setMeta(({ image, ...rest }) => {
        const next = change(image)
        return next ? { ...rest, image: next } : rest
      }),
    []
  )
  const [linkOpen, setLinkOpen] = useState(false)
  const openLink = useRef(() => setLinkOpen(true))
  // Drop and paste: videos to the video queue, every other file to the image queue.
  const insertFiles = useRef<
    (files: File[], pos: number) => void
  >(() => undefined)
  const editor = useEditor({
    extensions: [
      ...editorExtensions,
      Extension.create({
        name: 'linkShortcut',
        addKeyboardShortcuts: () => ({
          'Mod-k': () => {
            openLink.current()
            return true
          }
        })
      })
    ],
    // ProseMirror rejects a doc with no children.
    content: doc.content?.length ? doc : undefined,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: 'post-body' },
      // Until the bar reports its height (onBarHeight).
      scrollMargin: SCROLL_MARGIN,
      scrollThreshold: SCROLL_MARGIN,
      handleDrop: (view, event, _slice, moved) => {
        const files = [...(event.dataTransfer?.files ?? [])]
        if (moved || files.length === 0) return false
        event.preventDefault()
        const pos =
          view.posAtCoords({
            left: event.clientX,
            top: event.clientY
          })?.pos ?? view.state.selection.from
        insertFiles.current(files, pos)
        return true
      },
      handlePaste: (view, event) => {
        const files = pastedFiles(event.clipboardData)
        if (files.length === 0) return false
        event.preventDefault()
        insertFiles.current(
          files,
          view.state.selection.from
        )
        return true
      }
    }
  })
  const upload = useImageUpload(slug, editor)
  const videos = useVideoUpload(slug, editor)
  const { dirty, status, save } = useSave(
    slug,
    editor,
    meta,
    videos.video !== undefined
  )
  insertFiles.current = (files, pos) => {
    const { videos: clips, others } = splitVideos(files)
    videos.insertFiles(clips, pos)
    upload.insertFiles(others, pos)
  }
  const [uploadErrors, setUploadErrors] =
    useState<UploadErrors>({})
  useEffect(() => {
    setUploadErrors((previous) =>
      nextUploadErrors(previous, {
        video: videos.error,
        image: upload.error
      })
    )
  }, [videos.error, upload.error])
  const { clearError } = upload
  const clearVideoError = videos.clearError
  useEffect(() => {
    if (status.kind === 'saving') {
      clearError()
      clearVideoError()
    }
  }, [status.kind, clearError, clearVideoError])
  const { image } = meta
  const onBarHeight = useCallback(
    (height: number) => {
      if (!editor || editor.isDestroyed) return
      const margin = scrollMargin(height)
      editor.view.setProps({
        scrollMargin: margin,
        scrollThreshold: margin
      })
    },
    [editor]
  )

  return (
    <main className={styles.editor}>
      <article className="post" lang={meta.lang}>
        <PostHeader
          initial={initialMeta}
          meta={meta}
          onChange={update}
          onEnterBody={() =>
            editor?.commands.focus('start')
          }
        />
        {image && (
          <PostFigure
            lead
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            fetchPriority="high"
            caption={
              <PlainEditable
                key={image.src}
                as="span"
                className={styles.leadCaption}
                initial={image.caption ?? ''}
                placeholder="Add a caption"
                onChange={(caption) =>
                  updateImage(
                    (current) =>
                      current && { ...current, caption }
                  )
                }
              />
            }
          />
        )}
        <EditorContent editor={editor} />
      </article>
      <EditorBar
        status={status}
        dirty={dirty}
        onSave={save}
        uploadStatus={uploadStatusText(
          videos.video,
          upload.uploading,
          videos.poster
        )}
        uploadError={uploadErrors.shown}
        onHeight={onBarHeight}
        tools={
          <>
            <FormatTools
              editor={editor}
              linkOpen={linkOpen}
              onLinkOpen={setLinkOpen}
            />
            <InsertTools
              editor={editor}
              uploading={upload.uploading !== undefined}
              onFiles={upload.insertFiles}
              publishing={videos.video !== undefined}
              onVideos={videos.insertFiles}
            >
              <FootnoteButton editor={editor} />
            </InsertTools>
            <FigureTools
              editor={editor}
              onSetPoster={videos.setPoster}
              posterBusy={videos.poster !== undefined}
            />
          </>
        }
        settings={
          <PostSettings meta={meta} onChange={update}>
            <LeadImageControls
              image={meta.image}
              uploading={upload.uploading !== undefined}
              onUpload={upload.uploadOne}
              onChange={updateImage}
            />
          </PostSettings>
        }
      />
    </main>
  )
}
