
import "./App.css";
import { Routes, Route } from "react-router-dom";

import Home from "./Home";
import Login from "./Login";
import Dashboard from "./Dashboard";
import Editor from "./Editor";
import PublicPortfolio from "./PublicPortfolio";
import Templates from "./Templates";
import ProtectedRoute from "./ProtectedRoute";
import WorkspaceLayout from "./WorkspaceLayout";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />

      <Route path="/login" element={<Login />} />

     
      <Route element={<WorkspaceLayout />}>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>
        <Route path="/templates" element={<Templates />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/editor/:id" element={<Editor />} />
      </Route>

      <Route
        path="/portfolio/:slug"
        element={<PublicPortfolio />}
      />
    </Routes>
  );
}

export default App;
