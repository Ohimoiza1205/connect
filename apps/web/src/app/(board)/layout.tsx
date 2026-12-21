/** Full-screen board pages: no site header, the board fills the window. */
export default function BoardLayout({ children }: { children: React.ReactNode }) {
  return <main id="main">{children}</main>;
}
