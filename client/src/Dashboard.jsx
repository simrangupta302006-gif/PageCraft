
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Copy,
  CopyPlus,
  ExternalLink,
  Sparkles,
  UserRound,
} from "lucide-react";
import { getTemplate } from "./templateData";

const TEMPLATE_NAMES = {
  teacher: "Teacher & Educator",
  student: "Student Portfolio",
  fresher: "Fresher & Graduate",
  "working-professional": "Working Professional",
  entrepreneur: "Entrepreneur & Founder",
  "content-creator": "Content Creator",
  developer: "Software Developer",
  uiux: "UI/UX Designer",
  "graphic-designer": "Graphic Designer",
  photographer: "Photographer",
  marketing: "Marketing Professional",
  architect: "Architect",
  writer: "Writer & Author",
};

const formatUpdatedDate = (portfolio) => {
  const updatedAt = portfolio.updatedAt || portfolio.createdAt;

  if (!updatedAt) return "Not updated yet";

  const date = new Date(updatedAt);

  if (Number.isNaN(date.getTime())) return "Not updated yet";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getPortfolioDetails = (portfolio) => {
  const blocks = Array.isArray(portfolio.content?.blocks)
    ? portfolio.content.blocks.filter(
        (block) =>
          block?.type &&
          !(block.type === "experience" && block.data?.hidden)
      )
    : [];
  const hero = blocks.find((block) => block.type === "hero")?.data || {};
  const templateId = portfolio.content?.profile?.profession;
  const templateName =
    TEMPLATE_NAMES[templateId] ||
    getTemplate(portfolio.theme || "developer").name;

  return {
    blocks,
    hero,
    templateName,
    theme: getTemplate(portfolio.theme || "developer"),
  };
};

function Dashboard() {
  const navigate = useNavigate();
  const [portfolios, setPortfolios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [portfolioTitle, setPortfolioTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [duplicatingId, setDuplicatingId] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPortfolios = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          navigate("/login");
          return;
        }

        const response = await fetch(
          "http://localhost:5000/api/portfolios",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load portfolios.");
        }

        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.portfolios)
            ? data.portfolios
            : [];

        setPortfolios(list.filter((item) => item && item._id));
      } catch (error) {
        console.error("Error fetching portfolios:", error);
        setError(error.message || "Unable to load portfolios.");
      } finally {
        setLoading(false);
      }
    };

    loadPortfolios();
  }, [navigate]);

  const handleCreatePortfolio = async (event) => {
    event.preventDefault();

    const title = portfolioTitle.trim();

    if (!title) {
      setError("Please enter a portfolio name.");
      return;
    }

    setCreating(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        "http://localhost:5000/api/portfolios",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ title }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create portfolio.");
      }

      const newPortfolio = data.portfolio || data;

      if (!newPortfolio || !newPortfolio._id) {
        throw new Error(
          "The server response did not contain a valid portfolio ID."
        );
      }

      setPortfolios((current) => [
        newPortfolio,
        ...current.filter((item) => item._id !== newPortfolio._id),
      ]);

      setPortfolioTitle("");
      setShowModal(false);
      navigate(`/editor/${newPortfolio._id}`);
    } catch (error) {
      console.error("Create portfolio error:", error);
      setError(error.message || "Unable to connect to server.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeletePortfolio = async (portfolio) => {
    const portfolioName = portfolio.title || "Untitled Portfolio";
    const confirmed = window.confirm(
      `Delete "${portfolioName}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(portfolio._id);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `http://localhost:5000/api/portfolios/${portfolio._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete portfolio.");
      }

      setPortfolios((current) =>
        current.filter((item) => item._id !== portfolio._id)
      );
    } catch (error) {
      console.error("Delete portfolio error:", error);
      setError(error.message || "Unable to connect to server.");
    } finally {
      setDeletingId("");
    }
  };

  const handleDuplicatePortfolio = async (portfolio) => {
    setDuplicatingId(portfolio._id);
    setError("");
    setStatusMessage("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `http://localhost:5000/api/portfolios/${portfolio._id}/duplicate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to duplicate portfolio.");
      }

      const duplicate = data.portfolio || data;

      if (!duplicate?._id) {
        throw new Error("The server response did not contain a valid portfolio ID.");
      }

      setPortfolios((current) => [duplicate, ...current]);
      setStatusMessage(`"${duplicate.title}" was duplicated.`);
    } catch (error) {
      console.error("Duplicate portfolio error:", error);
      setError(error.message || "Unable to connect to server.");
    } finally {
      setDuplicatingId("");
    }
  };

  const handleCopyLink = async (portfolio) => {
    if (!portfolio.slug) {
      setError("This published portfolio does not have a shareable link.");
      return;
    }

    const url = `${window.location.origin}/portfolio/${portfolio.slug}`;
    setError("");

    try {
      await navigator.clipboard.writeText(url);
      setError("");
      setCopiedId(portfolio._id);
    } catch (error) {
      console.error("Copy portfolio link error:", error);
      setError("Unable to copy the portfolio link. Please copy it from the address bar.");
    }
  };

  if (loading) {
    return <div className="dashboard-page">Loading...</div>;
  }

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="dashboard-logo">
          Page<span>Craft</span>
        </div>

        <button
          className="logout-btn"
          onClick={() => {
            localStorage.removeItem("token");
            navigate("/login");
          }}
        >
          Logout
        </button>
      </nav>

      <main className="dashboard-content">
        <section className="dashboard-header">
          <div>
            <p className="dashboard-label">DASHBOARD</p>
            <h1>Welcome to PageCraft</h1>
            <p>
              Create, manage and customize your professional portfolios.
            </p>
          </div>

          <button
            className="create-portfolio-btn"
            onClick={() => navigate("/templates")}
          >
            + Create New Portfolio
          </button>
        </section>

        {error && (
          <p role="alert" className="dashboard-error">
            {error}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="dashboard-status">
            {statusMessage}
          </p>
        )}

        <section className="portfolio-section">
          <div className="portfolio-section-heading">
            <h2>Your Portfolios</h2>
            <span>
              {portfolios.length}{" "}
              {portfolios.length === 1 ? "portfolio" : "portfolios"}
            </span>
          </div>

          {portfolios.length === 0 ? (
            <div className="empty-state">
              <h3>No portfolios yet</h3>
              <p>Create your first portfolio to get started.</p>
            </div>
          ) : (
            <div className="portfolio-grid">
              {portfolios.map((portfolio) => {
                const { blocks, hero, templateName, theme } =
                  getPortfolioDetails(portfolio);
                const heroName =
                  hero.name ||
                  portfolio.content?.profile?.displayName ||
                  portfolio.title;
                const profileImage =
                  hero.profileImage ||
                  portfolio.content?.profile?.profileImage;

                return (
                  <article className="portfolio-card" key={portfolio._id}>
                    <div
                      className="portfolio-card-preview"
                      style={{
                        "--preview-text": theme.theme.text,
                        "--preview-primary": theme.theme.primary,
                      }}
                      role="img"
                      aria-label={`Preview of ${portfolio.title || "Untitled Portfolio"}`}
                    >
                      <div className="portfolio-preview-topbar">
                        <span className="portfolio-preview-brand">
                          Page<span>Craft</span>
                        </span>
                        <span className="portfolio-preview-owner">
                          {heroName || "Your Name"}
                        </span>
                      </div>
                      <div className="portfolio-preview-hero">
                        {profileImage ? (
                          <img
                            className="portfolio-preview-photo"
                            src={profileImage}
                            alt=""
                          />
                        ) : (
                          <span className="portfolio-preview-photo is-empty">
                            <UserRound size={26} aria-hidden="true" />
                          </span>
                        )}
                        <div className="portfolio-preview-hero-content">
                          <span className="portfolio-preview-label">
                            HELLO, I'M
                          </span>
                          <strong>{heroName || "Your Name"}</strong>
                          <span className="portfolio-preview-role">
                            {hero.role || templateName}
                          </span>
                          <p>
                            {hero.introduction ||
                              hero.description ||
                              portfolio.title}
                          </p>
                          <span className="portfolio-preview-button">
                            {hero.buttonText || "Contact Me"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="portfolio-card-content">
                      <div className="portfolio-card-heading">
                        <div className="portfolio-card-title-row">
                          <h3>{portfolio.title || "Untitled Portfolio"}</h3>
                          <span
                            className={`portfolio-status ${portfolio.published ? "is-published" : ""}`}
                          >
                            {portfolio.published ? "Published" : "Draft"}
                          </span>
                        </div>
                        <div className="portfolio-card-meta">
                          <div className="portfolio-card-meta-item">
                            <span>Theme</span>
                            <strong>{theme.name}</strong>
                          </div>
                          <div className="portfolio-card-meta-item">
                            <span>Template</span>
                            <strong>{templateName}</strong>
                          </div>
                          <div className="portfolio-card-meta-item">
                            <span>Sections</span>
                            <strong>
                              {blocks.length}{" "}
                              {blocks.length === 1 ? "section" : "sections"}
                            </strong>
                          </div>
                          <div className="portfolio-card-meta-item">
                            <span>Last Updated</span>
                            <strong>{formatUpdatedDate(portfolio)}</strong>
                          </div>
                        </div>
                      </div>

                      <div className="portfolio-card-actions">
                        <button
                          type="button"
                          className="portfolio-action-btn is-primary"
                          onClick={() => navigate(`/editor/${portfolio._id}`)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="portfolio-action-btn"
                          onClick={() => handleDuplicatePortfolio(portfolio)}
                          disabled={duplicatingId === portfolio._id}
                        >
                          <CopyPlus size={15} aria-hidden="true" />
                          {duplicatingId === portfolio._id
                            ? "Duplicating..."
                            : "Duplicate"}
                        </button>
                        <button
                          type="button"
                          className="portfolio-action-btn is-danger"
                          onClick={() => handleDeletePortfolio(portfolio)}
                          disabled={deletingId === portfolio._id}
                          aria-label={`Delete ${portfolio.title || "portfolio"}`}
                        >
                          {deletingId === portfolio._id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                        {portfolio.published && (
                          <>
                            <a
                              className="portfolio-action-btn"
                              href={
                                portfolio.slug
                                  ? `/portfolio/${portfolio.slug}`
                                  : undefined
                              }
                              target="_blank"
                              rel="noreferrer"
                              aria-disabled={!portfolio.slug}
                              onClick={(event) => {
                                if (!portfolio.slug) event.preventDefault();
                              }}
                            >
                              <ExternalLink size={15} aria-hidden="true" />
                              View Portfolio
                            </a>
                            <button
                              type="button"
                              className="portfolio-action-btn"
                              onClick={() => handleCopyLink(portfolio)}
                              disabled={!portfolio.slug}
                            >
                              <Copy size={15} aria-hidden="true" />
                              {copiedId === portfolio._id
                                ? "Copied!"
                                : "Copy Link"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {showModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!creating) setShowModal(false);
          }}
        >
          <div
            className="create-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setShowModal(false)}
              disabled={creating}
            >
              ×
            </button>

            <div className="modal-icon"><Sparkles size={23} aria-hidden="true" /></div>

            <h2>Create your portfolio</h2>

            <p className="modal-description">
              Give your portfolio a name. You can customize everything
              inside the editor later.
            </p>

            <form onSubmit={handleCreatePortfolio}>
              <label htmlFor="portfolio-title">Portfolio name</label>

              <input
                id="portfolio-title"
                type="text"
                placeholder="e.g. My Developer Portfolio"
                value={portfolioTitle}
                onChange={(event) => setPortfolioTitle(event.target.value)}
                autoFocus
                required
                maxLength={100}
                disabled={creating}
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowModal(false)}
                  disabled={creating}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="modal-create-btn"
                  disabled={creating}
                >
                  {creating ? "Creating..." : "Create Portfolio →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
