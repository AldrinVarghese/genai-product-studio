// Filter buttons + search box. It doesn't own any state: the parent (App) does,
// and passes the current value + a function to change it ("lifting state up").
const FILTERS = [
  ['all', 'All'],
  ['pass', 'QC pass'],
  ['fail', 'QC fail'],
  ['pending', 'Not reviewed'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
]

export default function FilterBar({ filter, setFilter, search, setSearch, counts }) {
  return (
    <div className="filterbar">
      {FILTERS.map(([value, label]) => (
        <button
          key={value}
          className={`chip ${filter === value ? 'chip--active' : ''}`}
          onClick={() => setFilter(value)}
        >
          {label} <span className="chip__count">{counts[value]}</span>
        </button>
      ))}
      <input
        className="search"
        placeholder="Search product or SKU…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}   // "controlled input": React owns the value
      />
    </div>
  )
}
