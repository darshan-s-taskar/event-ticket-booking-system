export function Brand() {
  return (
    <span className="brand">
      <svg aria-hidden="true" width="40" height="38" viewBox="0 0 40 38">
        <g transform="rotate(-20 20 19)">
          <path fill="#ffca28" d="M6 7h28a4 4 0 0 1 4 4v5a3 3 0 0 0 0 6v5a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-5a3 3 0 0 0 0-6v-5a4 4 0 0 1 4-4Z"/>
          <path d="M26 9v20" stroke="#171711" strokeWidth="2" strokeDasharray="3 2.8"/>
          <path d="m14 12 2 4.5 5 .5-3.8 3.3 1.1 5-4.3-2.6-4.3 2.6 1.1-5L7 17l5-.5Z" fill="#171711"/>
        </g>
      </svg>
      Frontrow
    </span>
  );
}

const paths = {
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  logout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 4.5 6 6",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z",
  venue: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
