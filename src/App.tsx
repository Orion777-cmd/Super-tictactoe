import {
  RouterProvider,
  createBrowserRouter,
  createRoutesFromElements,
  Route,
} from "react-router-dom";

import Home from "./pages/Home";
import CreateRoom from "./pages/CreateRoom";
import JoinRoom from "./pages/JoinRoom";
import Game from "./pages/Game";
import HowToPlay from "./pages/HowToPlay";
import ErrorBoundary from "./ui/ErrorBoundary";
import { Analytics } from "@vercel/analytics/react";

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/">
      <Route index element={<Home />} />
      <Route path="how-to-play" element={<HowToPlay />} />
      <Route path="create-room" element={<CreateRoom />} />
      <Route path="join-room" element={<JoinRoom />} />
      <Route path="join-room/:roomId" element={<JoinRoom />} />
      <Route path="game/:roomId" element={<Game />} />
      <Route path="*" element={<Home />} />
    </Route>
  )
);

function App() {
  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
      <Analytics />
    </ErrorBoundary>
  );
}

export default App;
