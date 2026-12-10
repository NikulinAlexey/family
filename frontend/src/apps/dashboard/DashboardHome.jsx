import Header from "@/shared/ui/Header.jsx";
import { useAuth } from "@/app/AuthContext.jsx";
import FamilyCalendar from "@/apps/dates/FamilyCalendar.jsx";
import "./dashboard.scss";

export default function DashboardHome() {
  const { familyId, family } = useAuth();

  return (
    <>
      <Header title={family?.name || "Семья"} />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container dashboard">
            {!familyId && <p className="empty">Выберите семью в меню аккаунта</p>}
            <FamilyCalendar variant="weeks" />
          </div>
        </div>
      </main>
    </>
  );
}
