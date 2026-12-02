import { RouterProvider, createBrowserRouter } from "react-router";
import { AuthProvider } from "./AuthContext.jsx";
import { routes } from "./routes.jsx";
import OfflineNotice from "@/shared/ui/OfflineNotice.jsx";

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
      <OfflineNotice />
    </AuthProvider>
  );
}
