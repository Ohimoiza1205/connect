/** Meeting link pages: open to everyone with the link, signed in or not (D-025). */
export default function MeetingLinkLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-col">{children}</div>;
}
