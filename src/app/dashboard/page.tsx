import { results } from "@/features/tracking/sample";

export default function Dashboard() {
  return (
    <>
      <h1>Sample results</h1>
      <p>Illustrative data only. No campaign has been published.</p>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th>Version</th>
            <th>Market</th>
            <th>Platform</th>
            <th>Enquiries</th>
            <th>Sales</th>
          </tr>
        </thead>
        <tbody>
          {results.map((row) => (
            <tr className="border-t" key={row.version}>
              <td className="py-4">{row.version}</td>
              <td>{row.market}</td>
              <td>{row.platform}</td>
              <td>{row.qualifiedEnquiries}</td>
              <td>{row.codeAttributedSales}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <a href="/create">Create another →</a>
    </>
  );
}
