import { Link } from "react-router-dom";

export function NotFound({ message }: { message?: string }) {
  return (
    <main className="page-center">
      <h1>Page not found</h1>
      <p className="muted">{message ?? "There's nothing at this address."}</p>
      <Link className="button" to="/">See everyone</Link>
    </main>
  );
}
