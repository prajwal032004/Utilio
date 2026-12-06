import Collections from "../../components/Collections";
import Directory from "../../components/Directory";
export const metadata = {
  title: "My toolkit",
  robots: { index: false },
  alternates: { canonical: "/collection/" },
};
export default function Page() {
  return (
    <div className="inner bound">
      <div className="breadcrumbs">
        <a href="/">Workspace</a> / My toolkit
      </div>
      <h1>My toolkit</h1>
      <p className="lead">Your saved and recently used tools on this device.</p>
      <Directory mode="local" />
      <Collections />
    </div>
  );
}
