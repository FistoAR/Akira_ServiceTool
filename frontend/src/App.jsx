// App.jsx
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Login from "./modules/auth/Login";
import Register from "./modules/auth/Register";
import Sidebar, { SidebarProvider, useSidebar } from "./components/SidePannel";
import NavBar from "./components/NavBar";
import Dashboard from "./modules/dashboard";
import Customers from "./modules/master/customers";
import ServiceCall from "./modules/serviceCall/ServiceCall.jsx";
import ServiceMaterial from "./modules/serviceMaterial/ServiceMaterial.jsx";
import ProductionMaterial from "./modules/production/ProductionMaterial.jsx";
import ProductionMaterialResponse from "./modules/production/productionMaterialResponse.jsx";
import ProductionMaster from "./modules/production/ProductionMaster.jsx";
import VerificationValidation from "./modules/production/VerificationValidation.jsx";
import ServiceMaterialResponse from "./modules/serviceMaterial/serviceMaterialResponse.jsx";
import Troubleshoot from "./modules/troubleshoot";
import ServiceCallResponse from "./modules/serviceCall/serviceCallResponse";
import { usePageTitle } from "./components/PageTitleNav";
import MasterPage from "./modules/master/MasterPage";
import CallAssignment from "./modules/serviceCall/serviceCallAssignment"
import EscalationPage from "./modules/master/esculation";
import ServiceCallEscalations from "./modules/serviceCall/ServiceCallEscalations";
import { NotificationProvider } from "./components/NotificationContext";
import { SocketProvider } from "./contexts/SocketContext";
import ServiceMaterialReports from "./modules/serviceMaterial/ServiceMaterialReports.jsx";
import ProductionMaterialReports from "./modules/production/ProductionMaterialReports.jsx";
import ServiceCallReports from "./modules/serviceCall/ServiceCallReports.jsx";
import ProtectedRoute from "./components/ProtectedRoute";


function NavBarWithTitle() {
  const pageTitle = usePageTitle();
  return <NavBar type={pageTitle} />;
}

function MainLayout() {
  const { isCollapsed, isFullScreen } = useSidebar();

  return (
    <div className="flex w-full min-w-full h-full max-w-full max-h-full overflow-hidden relative">
      {!isFullScreen && <Sidebar />}
      <main
        className={`
          flex-1 w-full bg-[#f2f8ff] h-full min-h-0 min-w-0
          ${isFullScreen ? "px-[24px] py-[8px] z-50 w-full" : "px-[19px] pt-[4px] pb-[8px]"}
          overflow-y-auto overflow-x-hidden md:overflow-hidden flex flex-col
          transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
        `}
      >
        <NavBarWithTitle />
        <div className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden md:overflow-hidden flex flex-col">
          <Routes>
          <Route
            path="dashboard"
            element={
              <ProtectedRoute requiredModules={["dashboardAdmin", "dashboardUser"]}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="masterPage"
            element={
              <ProtectedRoute
                requiredModules={[
                  "partyTypes", "warrantyRules", "segments", "fourM", "units", "sites", "employees", "roleAccess", "escalation"
                ]}
              >
                <MasterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="customers"
            element={
              <ProtectedRoute requiredModules={["customers"]}>
                <Customers />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceCall"
            element={
              <ProtectedRoute
                requiredModules={["serviceCallResponse", "callReg", "callAssign", "callEscalation", "callReports"]}
                requireManagement={true}
                fallbackToResponse="/serviceCallResponse"
              >
                <ServiceCall />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceCall/assignment"
            element={
              <ProtectedRoute
                requiredModules={["callAssign"]}
                requireManagement={true}
                fallbackToResponse="/serviceCallResponse"
              >
                <CallAssignment />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceCall/reports"
            element={
              <ProtectedRoute
                requiredModules={["callReports", "serviceCallResponse"]}
                requireManagement={false}
              >
                <ServiceCallReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceCall/escalations"
            element={
              <ProtectedRoute
                requiredModules={["callEscalation"]}
                requireManagement={true}
                fallbackToResponse="/serviceCallResponse"
              >
                <ServiceCallEscalations />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceCallResponse"
            element={
              <ProtectedRoute requiredModules={["serviceCallResponse"]}>
                <ServiceCallResponse />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceMaterial"
            element={
              <ProtectedRoute
                requiredModules={["matInward", "matReports"]}
                requireManagement={true}
                fallbackToResponse="/serviceMaterialResponse"
              >
                <ServiceMaterial />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceMaterial/reports"
            element={
              <ProtectedRoute
                requiredModules={["matReports"]}
                requireManagement={true}
                fallbackToResponse="/serviceMaterialResponse"
              >
                <ServiceMaterialReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="serviceMaterialResponse"
            element={
              <ProtectedRoute requiredModules={["serviceMaterialResponse"]}>
                <ServiceMaterialResponse />
              </ProtectedRoute>
            }
          />
          <Route
            path="productionMaterial"
            element={
              <ProtectedRoute
                requiredModules={["prodNC", "prodReports"]}
                requireManagement={true}
                fallbackToResponse="/productionMaterialResponse"
              >
                <ProductionMaterial />
              </ProtectedRoute>
            }
          />
          <Route
            path="productionMaterial/master"
            element={
              <ProtectedRoute
                requiredModules={["productionMaster", "prodNC"]}
                requireManagement={true}
                fallbackToResponse="/productionMaterialResponse"
              >
                <ProductionMaster />
              </ProtectedRoute>
            }
          />
          <Route
            path="productionMaterial/reports"
            element={
              <ProtectedRoute
                requiredModules={["prodReports"]}
                requireManagement={true}
                fallbackToResponse="/productionMaterialResponse"
              >
                <ProductionMaterialReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="productionMaterialResponse"
            element={
              <ProtectedRoute requiredModules={["productionMaterialResponse"]}>
                <ProductionMaterialResponse />
              </ProtectedRoute>
            }
          />
          <Route
            path="productionMaterial/verification-validation"
            element={
              <ProtectedRoute requiredModules={["verificationValidation"]}>
                <VerificationValidation />
              </ProtectedRoute>
            }
          />
          <Route
            path="troubleshoot"
            element={
              <ProtectedRoute requiredModules={["troubleshoot"]}>
                <Troubleshoot />
              </ProtectedRoute>
            }
          />
          <Route
            path="escalation"
            element={
              <ProtectedRoute requiredModules={["escalation"]}>
                <EscalationPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <NotificationProvider>
        <SocketProvider>
          <SidebarProvider>
            <Routes>
              <Route path="/" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/*" element={<MainLayout />} />
            </Routes>
          </SidebarProvider>
        </SocketProvider>
      </NotificationProvider>
    </Router>
  );
}

export default App;
