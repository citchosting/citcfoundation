import { useEffect, useState } from 'react';
import { useEditor, EditorContent, Mark, Node } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Minus,
  Link as LinkIcon,
  Unlink,
  Image as ImageIcon,
  FileText,
  Undo2,
  Redo2,
  Highlighter,
} from 'lucide-react';
import { MediaPickerModal } from './editor/MediaPickerModal.js';
import { apiFetch } from '../lib/api.js';
import type { MediaItem } from '../pages/MediaPage.js';

const TextStyleSpan = Mark.create({
  name: 'textStyleSpan',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => el.style.color || null,
        renderHTML: (attrs) => (attrs.color ? { style: `color: ${attrs.color}` } : {}),
      },
      fontSize: {
        default: null,
        parseHTML: (el) => el.style.fontSize || null,
        renderHTML: (attrs) => (attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[style]' }];
  },
  renderHTML({ HTMLAttributes }) {
    const styles: string[] = [];
    if (HTMLAttributes.color) styles.push(`color: ${HTMLAttributes.color}`);
    if (HTMLAttributes.fontSize) styles.push(`font-size: ${HTMLAttributes.fontSize}`);
    return ['span', styles.length ? { style: styles.join('; ') } : {}, 0];
  },
});

const HighlightMark = Mark.create({
  name: 'highlightMark',
  addAttributes() {
    return {
      color: {
        default: '#FFE494',
        parseHTML: (el) => el.style.backgroundColor || el.getAttribute('data-color') || '#FFE494',
        renderHTML: (attrs) => ({
          'data-color': attrs.color,
          style: `background-color: ${attrs.color}`,
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'mark' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['mark', HTMLAttributes, 0];
  },
});

const InlineImage = Node.create({
  name: 'inlineImage',
  group: 'block',
  draggable: true,
  atom: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: '' },
    };
  },
  parseHTML() {
    return [{ tag: 'img[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['img', { src: HTMLAttributes.src, alt: HTMLAttributes.alt || '' }];
  },
});

const StyledLink = Mark.create({
  name: 'styledLink',
  inclusive: false,
  addAttributes() {
    return {
      href: { default: null },
      target: { default: '_blank' },
      rel: { default: 'noopener noreferrer' },
      class: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'a[href]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['a', HTMLAttributes, 0];
  },
});

export function TiptapEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) {
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [docPickerMode, setDocPickerMode] = useState<'link' | 'button' | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [textColor, setTextColor] = useState('#14213D');
  const [highlightColor, setHighlightColor] = useState('#FFE494');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        link: false,
      }),
      TextStyleSpan,
      HighlightMark,
      InlineImage,
      StyledLink,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) return null;

  const activeHeading =
    ([1, 2, 3, 4, 5, 6] as const).find((lvl) => editor.isActive('heading', { level: lvl })) ?? 0;

  const applyHeading = (val: string) => {
    const lvl = Number(val);
    if (!lvl) {
      editor.chain().focus().setParagraph().run();
    } else {
      editor
        .chain()
        .focus()
        .toggleHeading({ level: lvl as 1 | 2 | 3 | 4 | 5 | 6 })
        .run();
    }
  };

  const applyFontSize = (size: string) => {
    if (!size) {
      editor.chain().focus().unsetMark('textStyleSpan').run();
      return;
    }
    const existingColor = editor.getAttributes('textStyleSpan').color as string | undefined;
    editor
      .chain()
      .focus()
      .setMark('textStyleSpan', { color: existingColor ?? null, fontSize: size })
      .run();
  };

  const applyColor = (color: string) => {
    setTextColor(color);
    const existingSize = editor.getAttributes('textStyleSpan').fontSize as string | undefined;
    editor
      .chain()
      .focus()
      .setMark('textStyleSpan', { color, fontSize: existingSize ?? null })
      .run();
  };

  const handlePickImage = async (mediaId: string) => {
    setImagePickerOpen(false);
    try {
      const res = await apiFetch<{ data: MediaItem[] }>('/api/v1/admin/media?kind=IMAGE&pageSize=100');
      const item = res.data.find((m) => m.id === mediaId);
      const src = item?.variants.large || item?.variants.medium || item?.variants.thumb;
      if (src) {
        editor
          .chain()
          .focus()
          .insertContent({ type: 'inlineImage', attrs: { src, alt: item?.altText || item?.originalName || '' } })
          .run();
      }
    } catch {
      // ignore fetch error
    }
  };

  const handlePickDocument = async (mediaId: string) => {
    const mode = docPickerMode;
    setDocPickerMode(null);
    try {
      const res = await apiFetch<{ data: MediaItem[] }>('/api/v1/admin/media?kind=PDF&pageSize=100');
      const item = res.data.find((m) => m.id === mediaId);
      const href = item?.variants.pdf;
      if (href) {
        const label = item?.originalName || 'Download Document (PDF)';
        const cls = mode === 'button' ? 'citc-doc-btn' : null;
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'text',
            text: label,
            marks: [{ type: 'styledLink', attrs: { href, target: '_blank', rel: 'noopener noreferrer', class: cls } }],
          })
          .run();
      }
    } catch {
      // ignore fetch error
    }
  };

  const applyHyperlink = () => {
    const trimmed = linkUrl.trim();
    if (trimmed) {
      editor
        .chain()
        .focus()
        .setMark('styledLink', { href: trimmed, target: '_blank', rel: 'noopener noreferrer', class: null })
        .run();
    }
    setLinkModalOpen(false);
  };

  return (
    <div className="rounded-md border border-slate-300 bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-1.5 text-xs">
        {/* Heading H1-H6 */}
        <select
          aria-label="Text heading"
          value={String(activeHeading)}
          onChange={(e) => applyHeading(e.target.value)}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
        >
          <option value="0">Paragraph</option>
          <option value="1">H1</option>
          <option value="2">H2</option>
          <option value="3">H3</option>
          <option value="4">H4</option>
          <option value="5">H5</option>
          <option value="6">H6</option>
        </select>

        {/* Text Size */}
        <select
          aria-label="Text size"
          defaultValue=""
          onChange={(e) => applyFontSize(e.target.value)}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
        >
          <option value="">Size</option>
          <option value="13px">Small</option>
          <option value="16px">Normal</option>
          <option value="20px">Large</option>
          <option value="24px">XL</option>
          <option value="30px">2XL</option>
        </select>

        <span className="mx-0.5 h-4 w-px bg-slate-300" />

        {/* Formatting */}
        <button
          type="button"
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('bold') ? 'bg-slate-200 text-[#14213D]' : ''}`}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('italic') ? 'bg-slate-200 text-[#14213D]' : ''}`}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('underline') ? 'bg-slate-200 text-[#14213D]' : ''}`}
        >
          <UnderlineIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('strike') ? 'bg-slate-200 text-[#14213D]' : ''}`}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-300" />

        {/* Color & Highlight */}
        <label className="flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5" title="Text color">
          <span className="text-[11px] font-bold" style={{ color: textColor }}>A</span>
          <input
            type="color"
            aria-label="Text color"
            value={textColor}
            onChange={(e) => applyColor(e.target.value)}
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5" title="Highlight color">
          <Highlighter className="h-3.5 w-3.5" />
          <input
            type="color"
            aria-label="Highlight color"
            value={highlightColor}
            onChange={(e) => {
              setHighlightColor(e.target.value);
              editor.chain().focus().setMark('highlightMark', { color: e.target.value }).run();
            }}
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
        {editor.isActive('highlightMark') && (
          <button
            type="button"
            onClick={() => editor.chain().focus().unsetMark('highlightMark').run()}
            className="rounded px-1.5 py-1 text-[11px] text-slate-600 hover:bg-slate-200"
          >
            Clear HL
          </button>
        )}

        <span className="mx-0.5 h-4 w-px bg-slate-300" />

        {/* Lists, Quote, HR */}
        <button
          type="button"
          title="Bullet list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('bulletList') ? 'bg-slate-200' : ''}`}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Numbered list"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('orderedList') ? 'bg-slate-200' : ''}`}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Blockquote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('blockquote') ? 'bg-slate-200' : ''}`}
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Divider line"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className="rounded p-1.5 hover:bg-slate-200"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-300" />

        {/* Link, Image, Document (Link or Button) */}
        <button
          type="button"
          title="Insert hyperlink"
          onClick={() => {
            const existing = editor.getAttributes('styledLink').href as string | undefined;
            setLinkUrl(existing || 'https://');
            setLinkModalOpen((v) => !v);
          }}
          className={`rounded p-1.5 hover:bg-slate-200 ${editor.isActive('styledLink') ? 'bg-slate-200' : ''}`}
        >
          <LinkIcon className="h-3.5 w-3.5" />
        </button>
        {editor.isActive('styledLink') && (
          <button
            type="button"
            title="Remove link"
            onClick={() => editor.chain().focus().unsetMark('styledLink').run()}
            className="rounded p-1.5 hover:bg-slate-200"
          >
            <Unlink className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          title="Insert image"
          onClick={() => setImagePickerOpen(true)}
          className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-slate-200"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Image</span>
        </button>
        <button
          type="button"
          title="Insert document as link"
          onClick={() => setDocPickerMode('link')}
          className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-slate-200"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Doc Link</span>
        </button>
        <button
          type="button"
          title="Insert document as button"
          onClick={() => setDocPickerMode('button')}
          className="flex items-center gap-1 rounded px-1.5 py-1 hover:bg-slate-200"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Doc Button</span>
        </button>

        <span className="mx-0.5 h-4 w-px bg-slate-300" />

        <button
          type="button"
          title="Undo"
          onClick={() => editor.chain().focus().undo().run()}
          className="rounded p-1.5 hover:bg-slate-200"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Redo"
          onClick={() => editor.chain().focus().redo().run()}
          className="rounded p-1.5 hover:bg-slate-200"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {linkModalOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <input
            type="url"
            placeholder="https://example.com or /donate"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            className="min-w-[200px] flex-1 rounded border border-slate-300 bg-white px-2.5 py-1"
          />
          <button
            type="button"
            onClick={applyHyperlink}
            className="rounded bg-[#14213D] px-3 py-1 font-medium text-white"
          >
            Apply Link
          </button>
          <button
            type="button"
            onClick={() => setLinkModalOpen(false)}
            className="rounded border border-slate-300 px-2.5 py-1"
          >
            Cancel
          </button>
        </div>
      )}

      <EditorContent editor={editor} className="p-3 text-sm focus:outline-none" />

      {imagePickerOpen && (
        <MediaPickerModal
          accept="image"
          onClose={() => setImagePickerOpen(false)}
          onSelect={handlePickImage}
        />
      )}

      {docPickerMode && (
        <MediaPickerModal
          accept="pdf"
          onClose={() => setDocPickerMode(null)}
          onSelect={handlePickDocument}
        />
      )}
    </div>
  );
}
