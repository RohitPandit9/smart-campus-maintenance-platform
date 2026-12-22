import { Toaster } from "react-hot-toast";
import AppRoutes from "./routes/AppRoutes.jsx";

export default function App() {
  return (
    <>
      <AppRoutes />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "#0c2f3b",
            color: "#fbf9f5",
            fontSize: "14px",
            borderRadius: "10px",
          },
          success: { iconTheme: { primary: "#10b981", secondary: "#fbf9f5" } },
          error: { iconTheme: { primary: "#ef4444", secondary: "#fbf9f5" } },
        }}
      />
    </>
  );
}
