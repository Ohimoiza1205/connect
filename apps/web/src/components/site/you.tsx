/** The visitor's own tile in a sample, when there is no camera: the usual figure, in blue. */
export function You({ waving }: { waving?: boolean }) {
  return (
    <span aria-hidden="true" className="you-tile">
      <svg viewBox="0 0 320 200">
        <circle cx="160" cy="82" r="34" />
        <path d="M92 200c0-42 30-68 68-68s68 26 68 68z" />
      </svg>
      {waving ? (
        <span className="you-hand">
          <svg viewBox="0 0 24 24">
            <path d="M7 11.5V6.2a1.3 1.3 0 0 1 2.6 0V11V4.3a1.3 1.3 0 0 1 2.6 0V11V5.2a1.3 1.3 0 0 1 2.6 0V11.8V7.6a1.3 1.3 0 0 1 2.6 0V14.5a6 6 0 0 1-6 6c-2.3 0-3.700-.9-4.900-2.8L4.3 14.2c-.9-1.5.9-2.8 2.100-1.6z" />
          </svg>
        </span>
      ) : null}
    </span>
  );
}
