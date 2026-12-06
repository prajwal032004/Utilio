import DeviceSettings from "../../components/DeviceSettings";
export const metadata = {
  title: "Device settings",
  robots: { index: false },
  alternates: { canonical: "/settings/" },
  description:
    "Manage browser preferences, theme, motion, recent tools, offline assets and consent.",
};
export default function Page() {
  return (
    <div className="bound inner settings-page">
      <nav className="breadcrumbs">
        <a href="/">Workspace</a> / Settings
      </nav>
      <h1>Device settings</h1>
      <p className="lead">
        Choose how UTLIO looks and what it remembers in this browser.
      </p>
      <DeviceSettings />
    </div>
  );
}
