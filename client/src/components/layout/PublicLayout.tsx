import { Outlet } from "react-router";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { MaintenanceBanner } from "./MaintenanceBanner";

export function PublicLayout() {
  return (
    <div className="min-h-screen">
      <MaintenanceBanner />
      <Navbar />
      <Outlet />
      <Footer />
    </div>
  );
}
