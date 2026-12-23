import type { Piece } from "@/components/classes/marked-work";

type Item = {
  id: string;
  title: string;
  file: { id: string; mime?: string } | null;
  board: { id: string; title: string; editedAt?: Date | null; sizeBytes?: number } | null;
};

/** A picture, PDF or whiteboard as something to read on the page, or null for anything else. */
export function pieceOf(item: Item): Piece | null {
  const { file, board } = item;
  if (file?.mime) {
    const src = `/api/files/${file.id}`;
    if (file.mime.startsWith("image/"))
      return { id: item.id, title: item.title, kind: "image", src, href: src };
    if (file.mime === "application/pdf")
      return { id: item.id, title: item.title, kind: "pdf", src, href: src };
  }
  if (board?.editedAt && board.sizeBytes) {
    return {
      id: item.id,
      title: item.title,
      kind: "board",
      src: `/api/boards/${board.id}/picture?full&v=${board.editedAt.getTime()}`,
      href: `/boards/${board.id}`,
    };
  }
  return null;
}
