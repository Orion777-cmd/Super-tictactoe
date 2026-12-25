import "./App.css";
import {
  RouterProvider,
  createBrowserRouter,
  createRoutesFromElements,
  Route,
} from "react-router-dom";

import GamePage from "./pages/gamepage/game.page";
import HomePage from "./pages/homepage/homepage";
import CreatePage from "./pages/createRoomPage/createroom.page";
import JoinPage from "./pages/joinRoomPage/joinroom.page";

import { ThemeProvider } from "./context/themeContext";
import { NotificationProvider } from "./context/NotificationContext";
import NotificationSystem from "./components/NotificationSystem/NotificationSystem";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";
import GameErrorBoundary from "./components/GameErrorBoundary/GameErrorBoundary";

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/">
      <Route index element={<HomePage />} />
      <Route
        path="game/:roomId"
        element={
          <GameErrorBoundary>
            <GamePage />
          </GameErrorBoundary>
        }
      />
      <Route path="create-room" element={<CreatePage />} />
      <Route path="join-room" element={<JoinPage />} />
      <Route path="join-room/:roomId" element={<JoinPage />} />
      <Route path="*" element={<HomePage />} />
    </Route>
  )
);

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <NotificationProvider>
          <div className="app-container">
            <RouterProvider router={router} />
            <NotificationSystem />
          </div>
        </NotificationProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
