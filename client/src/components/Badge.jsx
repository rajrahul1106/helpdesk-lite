// "In Progress" -> "badge badge-in-progress", "Urgent" -> "badge badge-urgent"
export default function Badge({ value }) {
    const modifier = value.toLowerCase().replace(/\s+/g, '-');
    return <span className={`badge badge-${modifier}`}>{value}</span>;
  }