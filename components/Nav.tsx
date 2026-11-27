import Link from "next/link";

export default function Nav() {
  return (
    <header className="topbar">
      <div className="container">
        <Link href="/" className="brand">
          TravelGather
        </Link>
        <nav aria-label="Main">
          <Link href="/outings">Outings</Link>
          <Link href="/join">Join — $49/yr</Link>
          <Link href="/account">My account</Link>
          <Link href="/leader">Leader</Link>
          <Link href="/admin">Admin</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/about">About &amp; safety</Link>
        </nav>
      </div>
    </header>
  );
}
