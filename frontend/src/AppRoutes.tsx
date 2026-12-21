import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import ArticlePage from "./pages/ArticlePage";
import CardsPage from "./pages/CardsPage";
import DemoPage from "./pages/DemoPage";
import EditionPage from "./pages/EditionPage";
import NotFoundPage from "./pages/NotFoundPage";
import PracticePage from "./pages/PracticePage";
import ProgressPage from "./pages/ProgressPage";
import PyqPage from "./pages/PyqPage";
import { PyqDetailPage, PyqsPage } from "./pages/PyqsPage";
import RevisionPage from "./pages/RevisionPage";
import SavedPage from "./pages/SavedPage";
import TodayPage from "./pages/TodayPage";
import { RealHome, RealEdition, RealArticle } from "./pages/RealPages";
import { useStudy } from "./state/StudyProvider";

export function AppRoutes() {
  const { client } = useStudy();
  if (client.mode === "http") return (
    <Routes><Route element={<Layout />}>
      <Route index element={<RealHome />} />
      <Route path="edition/:editionId" element={<RealEdition />} />
      <Route path="article/:articleId" element={<RealArticle />} />
      <Route path="pyqs" element={<PyqsPage />} />
      <Route path="pyqs/:questionId" element={<PyqDetailPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route></Routes>
  );
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route path="pyqs" element={<PyqsPage />} />
        <Route path="pyqs/:questionId" element={<PyqDetailPage />} />
        <Route path="edition/:editionId" element={<EditionPage />} />
        <Route path="article/:articleId" element={<ArticlePage />} />
        <Route path="article/:articleId/pyqs" element={<PyqPage />} />
        <Route path="article/:articleId/practice" element={<PracticePage />} />
        <Route path="article/:articleId/cards" element={<CardsPage />} />
        <Route path="revision" element={<RevisionPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="saved" element={<SavedPage />} />
        <Route path="demo" element={<DemoPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
