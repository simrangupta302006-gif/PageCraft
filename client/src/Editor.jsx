
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Eye,
  FileDown,
  FolderKanban,
  Globe2,
  GripVertical,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Save,
  Sparkles,
  UserRound,
  Wrench
} from "lucide-react";
import { getTemplate } from "./templateData";
import {
  isCurrentlyWorking,
  toMonthInputValue
} from "./experienceUtils";
import { PortfolioView } from "./PublicPortfolio";
import "./pagecraftThemes.css";
import "./Editor.css";

const API = "http://localhost:5000/api/portfolios";

const SOCIAL_LINKS = ["github", "instagram", "linkedin", "youtube"];

const themeOptions = [
  { id: "developer", name: "Developer", color: "#172033" },
  { id: "creative", name: "Creative", color: "#a34e80" },
  { id: "student", name: "Student", color: "#3478c8" },
  { id: "professional", name: "Professional", color: "#246b75" },
  { id: "minimal", name: "Minimal", color: "#4c4943" },
  { id: "startup", name: "Startup", color: "#168778" }
];

const SETTINGS_TABS = [
  { id: "details", label: "Details" },
  { id: "profile", label: "Profile" },
  { id: "actions", label: "Actions" }
];

const createId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createBlock = (type) => {
  const defaults = {
    hero: {
      name: "Your Name",
      role: "Your Professional Title",
      description: "Introduce yourself and explain what you do.",
      introduction: "Welcome to my portfolio.",
      buttonText: "Contact Me",
      profileImage: "",
      links: {
        github: "",
        instagram: "",
        linkedin: "",
        youtube: ""
      }
    },
    about: {
      title: "About Me",
      description: "Tell visitors about yourself, your background and your goals."
    },
    skills: {
      title: "Skills & Expertise",
      skills: "Add your skills, separated by commas."
    },
    projects: {
      title: "Featured Projects",
      description: "Showcase your best work.",
      projects: [
        {
          id: createId(),
          title: "Project One",
          description: "Describe your project.",
          image: "",
          url: "",
          repository: ""
        }
      ]
    },
    experience: {
      title: "Experience",
      role: "",
      company: "",
      startDate: "",
      endDate: "",
      currentlyWorking: false,
      experienceProof: null,
      description: "",
      hidden: false
    },
    contact: {
      title: "Let's Connect",
      email: "",
      phone: "",
      location: "",
      website: "",
      github: "",
      instagram: "",
      linkedin: "",
      youtube: "",
      footerText: "Thank you for visiting my portfolio."
    }
  };

  return {
    id: createId(),
    type,
    data: structuredClone(defaults[type] || {})
  };
};

async function imageToDataUrl(file) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please choose a valid image file.");
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Please choose an image smaller than 12 MB.");
  }

  const image = new Image();
  const source = URL.createObjectURL(file);

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = source;
    });

    const maxDimension = 1200;
    const ratio = Math.min(
      1,
      maxDimension / Math.max(image.naturalWidth, image.naturalHeight)
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to process this image.");
    }

    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const result = canvas.toDataURL("image/jpeg", 0.78);

    if (result.length > 2_000_000) {
      throw new Error(
        "This image is still too large. Please select a smaller image."
      );
    }

    return result;
  } finally {
    URL.revokeObjectURL(source);
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Unable to read this file."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new Error("Unable to read this file."));
    reader.readAsDataURL(file);
  });
}

function safeUrl(value) {
  if (!value) return "";

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function ExternalLink({ href, children }) {
  const url = safeUrl(href);

  if (!url) return null;

  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
// Calculate portfolio completeness based on user-provided content
function calculatePortfolioCompletion(blocks) {
  const placeholders = [
    "your name",
    "your professional title",
    "introduce yourself and explain what you do.",
    "welcome to my portfolio.",
    "tell visitors about yourself, your background and your goals.",
    "add your skills, separated by commas.",
    "project one",
    "new project",
    "describe your project."
  ];

  const isFilled = (value) => {
    const text = String(value ?? "").trim().toLowerCase();
    return text.length > 0 && !placeholders.includes(text);
  };

  const hasBlock = (type, condition) =>
    blocks.some(
      (block) =>
        block.type === type &&
        !block.data?.hidden &&
        condition(block.data || {})
    );

  const sections = [
    {
      name: "Personal Information",
      weight: 20,
      completed: hasBlock(
        "hero",
        (data) => isFilled(data.name) && isFilled(data.role)
      )
    },
    {
      name: "Introduction",
      weight: 10,
      completed: hasBlock(
        "hero",
        (data) => isFilled(data.introduction ?? data.description)
      )
    },
    {
      name: "About Me",
      weight: 15,
      completed: hasBlock(
        "about",
        (data) => isFilled(data.description)
      )
    },
    {
      name: "Skills",
      weight: 15,
      completed: hasBlock(
        "skills",
        (data) =>
          isFilled(data.skills) &&
          String(data.skills).split(",").some(isFilled)
      )
    },
    {
      name: "Projects",
      weight: 25,
      completed: hasBlock(
        "projects",
        (data) =>
          Array.isArray(data.projects) &&
          data.projects.some(
            (project) =>
              isFilled(project.title) &&
              isFilled(project.description)
          )
      )
    },
    {
      name: "Contact Information",
      weight: 15,
      completed: hasBlock(
        "contact",
        (data) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            String(data.email || "").trim()
          )
      )
    }
  ];

  const score = sections.reduce(
    (total, section) =>
      total + (section.completed ? section.weight : 0),
    0
  );

  return { score, sections };
}
export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const profilePhotoInput = useRef(null);
  const projectPhotoInput = useRef(null);

  const [portfolio, setPortfolio] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [themeId, setThemeId] = useState("developer");
  const [activeBlockId, setActiveBlockId] = useState("");
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState("details");
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [photoTarget, setPhotoTarget] = useState(null);

  const [profile, setProfile] = useState({
    profession: "",
    displayName: "",
    profileImage: "",
    links: {
      github: "",
      instagram: "",
      linkedin: "",
      youtube: ""
    },
    footer: ""
  });

  const token = () => localStorage.getItem("token");

  const getAuthHeaders = (json = false) => ({
    Authorization: `Bearer ${token()}`,
    ...(json ? { "Content-Type": "application/json" } : {})
  });

  const handleSettingsTabKeyDown = (event) => {
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;

    event.preventDefault();
    const currentIndex = SETTINGS_TABS.findIndex(
      (tab) => tab.id === activeSettingsTab
    );
    const nextIndex =
      (currentIndex + direction + SETTINGS_TABS.length) % SETTINGS_TABS.length;
    const nextTab = SETTINGS_TABS[nextIndex];

    setActiveSettingsTab(nextTab.id);
    event.currentTarget.parentElement
      ?.querySelector(`[data-settings-tab="${nextTab.id}"]`)
      ?.focus();
  };

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setHydrated(false);
    setError("");

    try {
      const response = await fetch(API, {
        headers: getAuthHeaders()
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load your portfolios.");
      }

      const list = Array.isArray(data) ? data : data.portfolios || [];
      const current = list.find((item) => item._id === id);

      if (!current) {
        throw new Error(
          "Portfolio not found. Return to the dashboard and try again."
        );
      }

      setPortfolio(current);
      setThemeId(current.theme || "developer");

      const content = current.content || {};
      const loadedBlocks = Array.isArray(content.blocks)
        ? content.blocks
        : [];

      const normalizedBlocks = loadedBlocks.map((block) => ({
        ...block,
        id: block.id || createId(),
        data: block.data || {}
      }));

      setBlocks(normalizedBlocks);

      setProfile({
        profession: content.profile?.profession || "",
        displayName: content.profile?.displayName || "",
        profileImage: content.profile?.profileImage || "",
        links: Object.fromEntries(
          SOCIAL_LINKS.map((key) => [
            key,
            content.profile?.links?.[key] || ""
          ])
        ),
        footer: content.profile?.footer || ""
      });

      setActiveBlockId(normalizedBlocks[0]?.id || "");
      setHydrated(true);
    } catch (err) {
      setError(err.message || "Unable to load portfolio.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!token()) {
      navigate("/login");
      return;
    }

    loadPortfolio();
  }, [loadPortfolio, navigate]);

  const updateBlock = (blockId, field, value) => {
    setBlocks((current) =>
      current.map((block) =>
        block.id === blockId
          ? {
              ...block,
              data: { ...block.data, [field]: value }
            }
          : block
      )
    );
  };

  const updateProject = (blockId, projectId, field, value) => {
    setBlocks((current) =>
      current.map((block) => {
        if (block.id !== blockId) return block;

        const projects = Array.isArray(block.data.projects)
          ? block.data.projects
          : [];

        return {
          ...block,
          data: {
            ...block.data,
            projects: projects.map((project) =>
              project.id === projectId
                ? { ...project, [field]: value }
                : project
            )
          }
        };
      })
    );
  };

  const updateProfileLink = (field, value) => {
    setProfile((current) => ({
      ...current,
      links: { ...current.links, [field]: value }
    }));
  };

  const addBlock = (type, index = blocks.length) => {
    const block = createBlock(type);

    setBlocks((current) => {
      const next = [...current];
      next.splice(index, 0, block);
      return next;
    });

    setActiveBlockId(block.id);
    setNotice(`${type.charAt(0).toUpperCase() + type.slice(1)} section added.`);
    setError("");
  };

  const deleteBlock = (blockId) => {
    if (!window.confirm("Delete this section from your portfolio?")) return;

    setBlocks((current) => current.filter((block) => block.id !== blockId));

    if (activeBlockId === blockId) {
      setActiveBlockId("");
    }
  };

  const duplicateBlock = (block) => {
    const copy = structuredClone(block);
    copy.id = createId();

    setBlocks((current) => {
      const index = current.findIndex((item) => item.id === block.id);
      const next = [...current];
      next.splice(index + 1, 0, copy);
      return next;
    });

    setActiveBlockId(copy.id);
  };

  const moveBlock = (blockId, direction) => {
    setBlocks((current) => {
      const from = current.findIndex((block) => block.id === blockId);
      const to = from + direction;

      if (from < 0 || to < 0 || to >= current.length) return current;

      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };

  const onBlockDragStart = (event, blockId) => {
    event.dataTransfer.setData("pagecraft/block-id", blockId);
    event.dataTransfer.effectAllowed = "move";
  };

  // Scroll the document while a dragged block is near the top or bottom edge.
  // The editor canvas itself is not a scroll container, so the document is the target.
  const handleBlockDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();

    const isNewSection = Array.from(event.dataTransfer.types || []).includes(
      "pagecraft/new-type"
    );
    event.dataTransfer.dropEffect = isNewSection ? "copy" : "move";

    const edgeSize = 100;
    const maxSpeed = 22;
    const pointerY = event.clientY;
    const viewportHeight = window.innerHeight;

    if (pointerY < edgeSize) {
      const speed = Math.max(2, Math.ceil(maxSpeed * (1 - pointerY / edgeSize)));
      window.scrollBy({ top: -speed, behavior: "auto" });
    } else if (pointerY > viewportHeight - edgeSize) {
      const distance = viewportHeight - pointerY;
      const speed = Math.max(2, Math.ceil(maxSpeed * (1 - distance / edgeSize)));
      window.scrollBy({ top: speed, behavior: "auto" });
    }
  };

  const onBlockDrop = (event, targetId) => {
    event.preventDefault();
    event.stopPropagation();

    const newType = event.dataTransfer.getData("pagecraft/new-type");
    const targetElement = event.currentTarget;
    const targetRect = targetElement.getBoundingClientRect();
    const insertAfter = event.clientY >= targetRect.top + targetRect.height / 2;

    if (newType) {
      const targetIndex = blocks.findIndex((block) => block.id === targetId);
      const insertIndex = targetIndex === -1
        ? blocks.length
        : targetIndex + (insertAfter ? 1 : 0);

      addBlock(newType, insertIndex);
      return;
    }

    const draggedId = event.dataTransfer.getData("pagecraft/block-id");
    if (!draggedId || draggedId === targetId) return;

    setBlocks((current) => {
      const fromIndex = current.findIndex((block) => block.id === draggedId);
      if (fromIndex === -1) return current;

      const next = [...current];
      const [movedBlock] = next.splice(fromIndex, 1);
      const targetIndexAfterRemoval = next.findIndex((block) => block.id === targetId);
      if (targetIndexAfterRemoval === -1) {
        next.push(movedBlock);
        return next;
      }

      const insertIndex = targetIndexAfterRemoval + (insertAfter ? 1 : 0);
      next.splice(insertIndex, 0, movedBlock);
      return next;
    });
  };
  

  const handleImageUpload = async (event, target) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setError("");
    setNotice("");

    try {
      const image = await imageToDataUrl(file);

      if (target.kind === "profile") {
        setProfile((current) => ({
          ...current,
          profileImage: image
        }));

        setBlocks((current) =>
          current.map((block) =>
            block.type === "hero"
              ? {
                  ...block,
                  data: { ...block.data, profileImage: image }
                }
              : block
          )
        );
      } else {
        updateProject(target.blockId, target.projectId, "image", image);
      }

      setNotice("Image added. Save your portfolio to keep the change.");
    } catch (err) {
      setError(err.message || "Could not process the image.");
    }
  };

  const handleExperienceProofUpload = async (event, blockId) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setError("");
    setNotice("");

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a PDF, JPG, PNG, or WEBP proof file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Choose an experience proof file smaller than 5 MB.");
      return;
    }

    try {
      const data = await fileToDataUrl(file);
      updateBlock(blockId, "experienceProof", {
        name: file.name,
        type: file.type,
        data,
        showPublicly: false
      });
      setNotice("Experience proof added. It stays private unless you share it.");
    } catch (err) {
      setError(err.message || "Could not read the experience proof.");
    }
  };

  const removeProfilePhoto = () => {
    setProfile((current) => ({ ...current, profileImage: "" }));

    setBlocks((current) =>
      current.map((block) =>
        block.type === "hero"
          ? { ...block, data: { ...block.data, profileImage: "" } }
          : block
      )
    );
  };

  const savePortfolio = async () => {
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const hero = blocks.find((block) => block.type === "hero");

      const content = {
        blocks,
        profile: {
          ...profile,
          displayName: hero?.data?.name || profile.displayName,
          profileImage:
            hero?.data?.profileImage || profile.profileImage
        }
      };

      const response = await fetch(`${API}/${id}`, {
        method: "PUT",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          title: portfolio?.title || "My Portfolio",
          theme: themeId,
          content
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save portfolio.");
      }

      const savedPortfolio = data.portfolio || data;

      setPortfolio((current) => ({
        ...current,
        ...savedPortfolio,
        content,
        theme: themeId
      }));

      setNotice("Portfolio saved successfully.");
      return true;
    } catch (err) {
      setError(err.message || "Unable to save portfolio.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Automatically persist edits after the user pauses typing/changing settings.
  // This keeps edits when navigating away and reopening the same portfolio.
  useEffect(() => {
    if (!hydrated || loading || !id || !token()) return undefined;

    const timeoutId = window.setTimeout(async () => {
      const hero = blocks.find((block) => block.type === "hero");
      const content = {
        blocks,
        profile: {
          ...profile,
          displayName: hero?.data?.name || profile.displayName,
          profileImage: hero?.data?.profileImage || profile.profileImage
        }
      };

      setSaving(true);
      try {
        const response = await fetch(`${API}/${id}`, {
          method: "PUT",
          headers: getAuthHeaders(true),
          body: JSON.stringify({
            title: portfolio?.title || "My Portfolio",
            theme: themeId,
            content
          })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Automatic save failed.");
        }
        setError("");
        setNotice("All changes saved automatically.");
      } catch (err) {
        setError(err.message || "Automatic save failed. Please click Save.");
      } finally {
        setSaving(false);
      }
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [blocks, profile, themeId, hydrated, loading, id, portfolio?.title]);

  const publishPortfolio = async () => {
    setError("");
    setNotice("");

    // Validate portfolio fields before publishing
    for (const block of blocks) {
      const data = block.data || {};

      if (data.hidden) continue;

      const fields = [];

      if (block.type === "contact") {
        fields.push(
          ["Email", data.email],
          ["Phone", data.phone],
          ["Website", data.website]
        );

        for (const social of [
          "github",
          "linkedin",
          "instagram",
          "youtube"
        ]) {
          fields.push([
            social,
            data.socials?.[social]
          ]);
        }
      }

      if (block.type === "projects") {
        for (const project of data.projects || []) {
          fields.push(
            ["Live project URL", project.url],
            ["Repository URL", project.repository]
          );
        }
      }

      for (const [label, value] of fields) {
        const validationError = validateField(label, value);

        if (validationError) {
          setError(
            `Cannot publish portfolio. ${label}: ${validationError}`
          );
          return;
        }
      }
    }

    setPublishing(true);
    try {
      const saved = await savePortfolio();
      if (!saved) return;

      const response = await fetch(`${API}/${id}/publish`, {
        method: "PUT",
        headers: getAuthHeaders()
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to publish portfolio.");
      }

      const published = data.portfolio || data;
      setPortfolio((current) => ({ ...current, ...published }));

      const publicUrl =
        `${window.location.origin}/portfolio/${published.slug}`;

      setNotice(`Published successfully. Public URL: ${publicUrl}`);

      try {
        await navigator.clipboard.writeText(publicUrl);
      } catch {
        window.prompt("Copy your public portfolio URL:", publicUrl);
      }
    } catch (err) {
      setError(err.message || "Unable to publish portfolio.");
    } finally {
      setPublishing(false);
    }
  };

  

const exportPdf = () => {
  // Print only the portfolio, leaving the editor untouched.
  const preview = document.querySelector(".portfolio-preview");
  if (!preview) {
    setError("Could not find the portfolio to export.");
    return;
  }

  // Make a temporary printable copy so inputs display their current values.
  const printable = preview.cloneNode(true);
  printable.querySelectorAll(".editor-field").forEach((field) => {
    const control = field.querySelector("input, textarea, select");
    if (!control) return;
    const value = document.createElement("div");
    value.className = "print-field-value";
    value.textContent = control.value || "";
    field.replaceWith(value);
  });
  printable.querySelectorAll(
    ".no-print, .block-toolbar, .hero-photo-actions, .project-image-actions"
  ).forEach((element) => element.remove());

  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    setError("Your browser blocked the print window. Allow pop-ups for localhost and try again.");
    return;
  }

  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((node) => node.outerHTML)
    .join("\n");

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>${(portfolio?.title || "Portfolio").replace(/[<>]/g, "")}</title>${styles}
<style>
@page { size: A4; margin: 10mm; }
html, body { margin: 0 !important; padding: 0 !important; width: 100%; background: transparent !important; }
body { background: transparent !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
.pagecraft-editor { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
.portfolio-preview { display:block !important; width:100% !important; max-width:none !important; height:auto !important; min-height:0 !important; overflow:visible !important; margin:0 !important; padding:0 !important; border:0 !important; box-shadow:none !important; }
.portfolio-preview, .portfolio-preview * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
.print-field-value { display:block !important; white-space:pre-wrap !important; overflow-wrap:anywhere !important; margin:0 0 13px !important; padding:0 !important; border:0 !important; background:transparent !important; color:inherit !important; font:inherit !important; line-height:1.6 !important; }
/* Shared PDF layout: each portfolio section starts on a fresh A4 page.
   This affects only the temporary print document, not the editor or published site. */
/* Each block is wrapped by .portfolio-print-block in the editor.
   Apply the page break to those sibling wrappers, not to the nested
   .pagecraft-block sections. This is the shared PDF rule for every template. */
.portfolio-preview .portfolio-print-block {
  break-inside: auto !important;
  page-break-inside: auto !important;
  break-after: auto !important;
  page-break-after: auto !important;
}
.portfolio-preview .portfolio-print-block + .portfolio-print-block {
  break-before: page !important;
  page-break-before: always !important;
}
.portfolio-preview .portfolio-print-block > .pagecraft-block {
  break-inside: auto !important;
  page-break-inside: auto !important;
}
/* PDF-only correction: template styles define large min-heights for hero and
   content sections. Keep those heights on the live portfolio, but let each
   section shrink to its actual content in the temporary print document. */
.portfolio-preview .portfolio-print-block,
.portfolio-preview .portfolio-print-block > .pagecraft-block,
.portfolio-preview .pagecraft-block {
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
}
.portfolio-preview .portfolio-print-block {
  flex: 0 0 auto !important;
  align-self: stretch !important;
}
/* Keep contact details and the footer grouped with their contact section. */
.portfolio-preview .pagecraft-block.contact-block {
  break-inside: avoid !important;
  page-break-inside: avoid !important;
}
.project-editor-card, .block-card, .project-card, .portfolio-footer {
  break-inside: avoid !important;
  page-break-inside: avoid !important;
}
img { max-width:100% !important; height:auto; }
</style></head><body></body></html>`);
  printWindow.document.close();
  const printRoot = printWindow.document.createElement("div");
  printRoot.className = "pagecraft-editor";
  printRoot.appendChild(printable);
  printWindow.document.body.appendChild(printRoot);

  const printWhenReady = () => {
    printWindow.focus();
    printWindow.print();
    // Keep the print window open so the browser can complete the print dialog.
  };

  const images = Array.from(printWindow.document.images);
  Promise.all(images.map((image) => image.complete ? Promise.resolve() : new Promise((resolve) => {
    image.onload = resolve;
    image.onerror = resolve;
  }))).then(() => printWindow.setTimeout(printWhenReady, 300));
};


  const design = getTemplate(themeId) || getTemplate("minimal");
  const previewHero = blocks.find((block) => block.type === "hero");
  const livePreviewPortfolio = {
    ...portfolio,
    theme: themeId,
    content: {
      ...(portfolio?.content || {}),
      blocks,
      profile: {
        ...profile,
        displayName: previewHero?.data?.name || profile.displayName,
        profileImage: previewHero?.data?.profileImage || profile.profileImage
      }
    }
  };

  const validateField = (label, value) => {
  const text = String(value ?? "").trim();
  const field = label.toLowerCase();

  // Optional empty fields are allowed
  if (!text) return "";

  // Email validation
  // Email validation
if (field === "email" || field === "email address") {
  const emailRegex =
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

  if (!emailRegex.test(text)) {
    return "Please enter a valid email address.";
  }
}

  // Phone validation
  if (field === "phone") {
    const digits = text.replace(/\D/g, "");

    if (
      !/^\+?[\d\s()-]+$/.test(text) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      return "Please enter a valid phone number.";
    }
  }

  // Website and social media validation
  const urlFields = [
    "website",
    "live project url",
    "repository url",
    "github",
    "linkedin",
    "instagram",
    "youtube"
  ];

  if (urlFields.includes(field)) {
    try {
      const url = new URL(text);

      if (!["http:", "https:"].includes(url.protocol)) {
        return "URL must start with http:// or https://.";
      }

      if (!url.hostname.includes(".")) {
        return "Please enter a valid website URL.";
      }

      const socialDomains = {
        github: "github.com",
        linkedin: "linkedin.com",
        instagram: "instagram.com",
        youtube: "youtube.com"
      };

      const expectedDomain = socialDomains[field];

      if (
        expectedDomain &&
        url.hostname !== expectedDomain &&
        !url.hostname.endsWith("." + expectedDomain)
      ) {
        return `Please enter a valid ${label} URL.`;
      }
    } catch {
      return "Please enter a valid URL.";
    }
  }

  return "";
};


  const renderField = (label, value, onChange, options = {}) => {
    // The section update callback expects (fieldName, value), while custom
    // callbacks expect only the new value. Route each form field correctly.
    const fieldByLabel = {
      "Your name": "name",
      "Professional title": "role",
      "Introduction": "description",
      "Button text": "buttonText",
      "Section heading": "title",
      "About me": "description",
      "Skills": "skills",
      "Project name": "title",
      "Project description": "description",
      "Live project URL": "url",
      "Repository URL": "repository",
      "Role / position": "role",
      "Company / organization": "company",
      "Start date": "startDate",
      "End date": "endDate",
      "Responsibilities and achievements": "description",
      "Email": "email",
      "Phone": "phone",
      "Location": "location",
      "Website": "website",
      "Footer text": "footerText"
    };

    const handleChange = (nextValue) => {
      if (onChange.length >= 2) {
        const field = options.field || fieldByLabel[label];
        if (field) onChange(field, nextValue);
      } else {
        onChange(nextValue);
      }
    };

    const validationError = validateField(label, value);

return (
  <label
    className={`editor-field ${
      validationError ? "field-invalid" : ""
    }`}
    key={options.key || label}
  >
    <span>{label}</span>

    {options.multiline ? (
      <textarea
        value={value ?? ""}
        rows={options.rows || 4}
        placeholder={
          options.placeholder || `Enter ${label.toLowerCase()}`
        }
        onChange={(event) => handleChange(event.target.value)}
        aria-invalid={Boolean(validationError)}
      />
    ) : (
      <input
        type={options.type || "text"}
        value={value ?? ""}
        placeholder={
          options.placeholder || `Enter ${label.toLowerCase()}`
        }
        onChange={(event) => handleChange(event.target.value)}
        aria-invalid={Boolean(validationError)}
      />
    )}

    {validationError && (
      <small className="field-error" role="alert">
        {validationError}
      </small>
    )}
  </label>
);
};

  const renderBlock = (block) => {
    const data = block.data || {};
    const update = (field, value) =>
      updateBlock(block.id, field, value);
    const currentlyWorking =
      block.type === "experience" && isCurrentlyWorking(data);

    return (
      <section
        className={`pagecraft-block ${block.type}-block`}
        key={block.id}
      >
        <div className="block-toolbar no-print">
          <strong title="Drag this section by its toolbar to reorder it">
            <GripVertical size={14} aria-hidden="true" /> {block.type.charAt(0).toUpperCase() + block.type.slice(1)} · Drag to move
          </strong>

          <div>
            <button type="button" onClick={() => moveBlock(block.id, -1)}>
              <ArrowUp size={14} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => moveBlock(block.id, 1)}>
              <ArrowDown size={14} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => duplicateBlock(block)}>
              Duplicate
            </button>
            <button type="button" onClick={() => deleteBlock(block.id)}>
              Delete
            </button>
          </div>
        </div>

        {block.type === "hero" && (
          <div className="hero-content">
            <div className="hero-photo-area">
              {profile.profileImage || data.profileImage ? (
                <img
                  className="hero-profile-image"
                  src={profile.profileImage || data.profileImage}
                  alt="Profile"
                />
              ) : (
                <div className="hero-profile-placeholder">
                  {String(data.name || "Y").trim().charAt(0).toUpperCase()}
                </div>
              )}

              <div className="no-print hero-photo-actions">
                <button
                  type="button"
                  onClick={() => profilePhotoInput.current?.click()}
                >
                  {profile.profileImage || data.profileImage
                    ? "Change photo"
                    : "Upload profile photo"}
                </button>

                {(profile.profileImage || data.profileImage) && (
                  <button type="button" onClick={removeProfilePhoto}>
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="hero-text">
              <p className="block-label">HELLO, I'M</p>

              {renderField("Your name", data.name, update, {
                placeholder: "Your full name"
              })}

              {renderField("Professional title", data.role, update, {
                placeholder: "Software Developer, Teacher, Designer..."
              })}

              {renderField(
                "Introduction",
                data.introduction ?? data.description,
                (value) => {
                  update("introduction", value);
                  update("description", value);
                },
                { multiline: true, rows: 3 }
              )}

              {renderField("Button text", data.buttonText, update)}
            </div>
          </div>
        )}

        {block.type === "about" && (
          <div className="section-content">
            <p className="block-label">ABOUT ME</p>
            {renderField("Section heading", data.title, update)}
            {renderField("About me", data.description, update, {
              multiline: true,
              rows: 6
            })}
          </div>
        )}

        {block.type === "skills" && (
          <div className="section-content">
            <p className="block-label">SKILLS & EXPERTISE</p>
            {renderField("Section heading", data.title, update)}
            {renderField("Skills", data.skills, update, {
              multiline: true,
              rows: 4,
              placeholder: "React, Java, UI Design, Communication..."
            })}

            <div className="skills-list">
              {String(data.skills || "")
                .split(",")
                .map((skill) => skill.trim())
                .filter(Boolean)
                .map((skill, index) => (
                  <span key={`${skill}-${index}`}>{skill}</span>
                ))}
            </div>
          </div>
        )}

        {block.type === "projects" && (
          <div className="section-content">
            <p className="block-label">SELECTED WORK</p>
            {renderField("Section heading", data.title, update)}
            {renderField("Introduction", data.description, update, {
              multiline: true,
              rows: 3
            })}

            {(Array.isArray(data.projects) ? data.projects : []).map(
              (project) => (
                <article className="project-editor-card" key={project.id}>
                  <div className="project-image-preview">
                    {project.image ? (
                      <img
                        src={project.image}
                        alt={project.title || "Project"}
                      />
                    ) : (
                      <div className="project-image-placeholder">
                        Project image
                      </div>
                    )}
                  </div>

                  <div className="project-editor-fields">
                    {renderField("Project name", project.title, (value) =>
                      updateProject(block.id, project.id, "title", value)
                    )}

                    {renderField(
                      "Project description",
                      project.description,
                      (value) =>
                        updateProject(
                          block.id,
                          project.id,
                          "description",
                          value
                        ),
                      { multiline: true, rows: 3 }
                    )}

                    {renderField("Live project URL", project.url, (value) =>
                      updateProject(block.id, project.id, "url", value),
                      { placeholder: "https://..." }
                    )}

                    {renderField(
                      "Repository URL",
                      project.repository,
                      (value) =>
                        updateProject(
                          block.id,
                          project.id,
                          "repository",
                          value
                        ),
                      { placeholder: "https://github.com/..." }
                    )}

                    <div className="no-print project-image-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoTarget({
                            kind: "project",
                            blockId: block.id,
                            projectId: project.id
                          });
                          projectPhotoInput.current?.click();
                        }}
                      >
                        {project.image ? "Change image" : "Upload project image"}
                      </button>

                      {project.image && (
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(
                              block.id,
                              project.id,
                              "image",
                              ""
                            )
                          }
                        >
                          Remove image
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          update(
                            "projects",
                            (data.projects || []).filter(
                              (item) => item.id !== project.id
                            )
                          )
                        }
                      >
                        Delete project
                      </button>
                    </div>
                  </div>
                </article>
              )
            )}

            <button
              className="secondary-action no-print"
              type="button"
              onClick={() =>
                update("projects", [
                  ...(data.projects || []),
                  {
                    id: createId(),
                    title: "New Project",
                    description: "",
                    image: "",
                    url: "",
                    repository: ""
                  }
                ])
              }
            >
              + Add project
            </button>
          </div>
        )}

        {block.type === "experience" && (
          <div className="section-content">
            <div className="section-heading-row">
              <p className="block-label">EXPERIENCE</p>

              <label className="hide-section-control no-print">
                <input
                  type="checkbox"
                  checked={Boolean(data.hidden)}
                  onChange={(event) =>
                    update("hidden", event.target.checked)
                  }
                />
                Hide section
              </label>
            </div>

            {!data.hidden && (
              <>
                {renderField("Section heading", data.title, update)}
                {renderField("Role / position", data.role, update)}
                {renderField("Company / organization", data.company, update)}

                <div className="editor-two-columns">
                  <label className="editor-field">
                    <span>Start date</span>
                    <input
                      type="month"
                      value={toMonthInputValue(data.startDate)}
                      onChange={(event) =>
                        update("startDate", event.target.value)
                      }
                    />
                  </label>
                  <label className="editor-field">
                    <span>End date</span>
                    <input
                      type={currentlyWorking ? "text" : "month"}
                      value={
                        currentlyWorking
                          ? "Present"
                          : toMonthInputValue(data.endDate)
                      }
                      disabled={currentlyWorking}
                      onChange={(event) =>
                        update("endDate", event.target.value)
                      }
                    />
                  </label>
                </div>

                <label className="experience-current-toggle no-print">
                  <input
                    type="checkbox"
                    checked={currentlyWorking}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      update("currentlyWorking", checked);
                      update("endDate", checked ? "Present" : "");
                    }}
                  />
                  <span>I currently work here</span>
                </label>

                {renderField(
                  "Responsibilities and achievements",
                  data.description,
                  update,
                  { multiline: true, rows: 5 }
                )}

                <div className="experience-proof-editor no-print">
                  <label className="experience-proof-upload">
                    <span>Upload proof (PDF/Image) — Optional</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(event) =>
                        handleExperienceProofUpload(event, block.id)
                      }
                    />
                  </label>

                  {data.experienceProof?.data && (
                    <div className="experience-proof-file">
                      <span title={data.experienceProof.name}>
                        {data.experienceProof.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => update("experienceProof", null)}
                      >
                        Remove proof
                      </button>
                    </div>
                  )}

                  <label className="experience-proof-public-toggle">
                    <input
                      type="checkbox"
                      checked={Boolean(data.experienceProof?.showPublicly)}
                      disabled={!data.experienceProof?.data}
                      onChange={(event) =>
                        update("experienceProof", {
                          ...data.experienceProof,
                          showPublicly: event.target.checked
                        })
                      }
                    />
                    <span>Show publicly on portfolio</span>
                  </label>
                  <p className="experience-proof-privacy-note">
                    Only share a document after removing sensitive details such
                    as salary or your personal address.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {block.type === "contact" && (
          <div className="section-content">
            <p className="block-label">GET IN TOUCH</p>
            {renderField("Section heading", data.title, update)}

            <div className="editor-two-columns">
              {renderField("Email", data.email, update, { type: "email" })}
              {renderField("Phone", data.phone, update, { type: "tel" })}
              {renderField("Location", data.location, update)}
              {renderField("Website", data.website, update, {
                placeholder: "https://..."
              })}
            </div>

            <div className="social-link-fields no-print">
              <h4>Social and professional links</h4>

              {SOCIAL_LINKS.map((field) =>
                renderField(
                  field.charAt(0).toUpperCase() + field.slice(1),
                  data[field] ?? profile.links?.[field] ?? "",
                  (value) => {
                    update(field, value);
                    updateProfileLink(field, value);
                  },
                  {
                    key: field,
                    placeholder: "https://..."
                  }
                )
              )}
            </div>

            <div className="contact-public-links">
              {data.email && (
                <a href={`mailto:${data.email}`}>{data.email}</a>
              )}
              {data.phone && (
                <a href={`tel:${data.phone}`}>{data.phone}</a>
              )}
              {data.location && <span>{data.location}</span>}

              {SOCIAL_LINKS.map((field) => (
                <ExternalLink key={field} href={data[field] || profile.links?.[field]}>
                  {field}
                </ExternalLink>
              ))}

              <ExternalLink href={data.website}>Website</ExternalLink>
            </div>

            {renderField(
              "Footer text",
              data.footerText ?? profile.footer,
              (value) => {
                update("footerText", value);
                setProfile((current) => ({
                  ...current,
                  footer: value
                }));
              },
              { multiline: true, rows: 2 }
            )}
          </div>
        )}
      </section>
    );
  };

  if (loading) {
    return <div className="editor-loading">Loading your portfolio...</div>;
  }

  if (!portfolio) {
    return (
      <div className="editor-loading">
        <p>{error || "Portfolio could not be loaded."}</p>
        <button type="button" onClick={() => navigate("/dashboard")}>
          Back to dashboard
        </button>
      </div>
    );
  }

  const templateTheme = design?.theme || {};

  const { score, sections } = calculatePortfolioCompletion(blocks);

  const scoreColor =
    score < 40
      ? "#ef4444"
      : score < 80
      ? "#d97706"
      : "#16a34a";

  return (
    <div className={previewMode ? "editor-fullscreen-preview" : "pagecraft-editor"}>
      <style>{`
        .pagecraft-editor {
          display: flex;
          height: 100vh;
          min-height: 0;
          flex-direction: column;
          overflow: hidden;
          color: #20283a;
          background: #f5f6fa;
          font-family: Inter, "Segoe UI", sans-serif;
        }

        .preview-exit-bar {
          position: sticky;
          top: 0;
          z-index: 30;
          display: flex;
          justify-content: flex-end;
          padding: 8px 5%;
          border-bottom: 1px solid #e5e7ef;
          background: rgba(255, 255, 255, .94);
          backdrop-filter: blur(12px);
        }

        .preview-exit-bar button {
          padding: 8px 12px;
          border: 1px solid #e0e4ed;
          border-radius: 8px;
          background: #fff;
          color: #343c4d;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .preview-exit-bar button:hover {
          border-color: #bcb7ff;
          color: #5146e8;
        }

        .editor-navbar {
          position: sticky;
          top: 0;
          z-index: 20;
          display: flex;
          flex: 0 0 auto;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px 20px;
          padding: 10px 20px;
          border-bottom: 1px solid #e5e7ef;
          background: #fff;
        }

        .editor-header-left {
          display: flex;
          min-width: 0;
          flex: 1 1 280px;
          align-items: center;
          gap: 11px;
        }

        .editor-back-button {
          display: grid;
          width: 38px;
          height: 38px;
          flex: 0 0 38px;
          place-items: center;
          border: 1px solid #e0e4ed;
          border-radius: 10px;
          background: #fff;
          color: #485166;
          cursor: pointer;
          transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
        }

        .editor-back-button:hover {
          border-color: #c8c0ff;
          background: #f7f6ff;
          color: #5146e8;
        }

        .editor-back-button:focus-visible,
        .editor-actions button:focus-visible,
        .editor-panel-collapse:focus-visible,
        .editor-panel-reopen:focus-visible {
          outline: 3px solid rgba(99, 91, 255, .25);
          outline-offset: 2px;
        }

        .editor-save-status {
          display: inline-flex;
          max-width: 190px;
          min-height: 30px;
          flex: 0 1 auto;
          align-items: center;
          gap: 7px;
          overflow: hidden;
          padding: 0 10px;
          border: 1px solid #dcefe4;
          border-radius: 999px;
          background: #f2fbf5;
          color: #18794e;
          font-size: 11px;
          font-weight: 700;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .editor-save-status::before {
          width: 7px;
          height: 7px;
          flex: 0 0 7px;
          border-radius: 50%;
          background: #22a06b;
          content: "";
        }

        .editor-save-status.is-saving {
          border-color: #e5e7ef;
          background: #f8f9fc;
          color: #667085;
        }

        .editor-save-status.is-saving::before {
          background: #98a2b3;
        }

        .editor-title {
          min-width: 0;
        }

        .editor-title strong {
          display: block;
          max-width: min(42vw, 520px);
          overflow: hidden;
          color: #22283a;
          font-size: 15px;
          font-weight: 750;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .editor-actions {
          display: flex;
          flex-wrap: wrap;
          flex: 0 0 auto;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
        }

        .editor-actions button {
          display: inline-flex;
          min-height: 40px;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 9px 13px;
          border: 1px solid #e0e4ed;
          border-radius: 10px;
          background: #fff;
          color: #343c4d;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: transform 160ms ease, border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
        }

        .editor-actions button:hover:not(:disabled) {
          transform: translateY(-1px);
          border-color: #c9c2ff;
          box-shadow: 0 4px 11px rgba(34, 30, 82, .08);
        }

        .editor-actions .publish-button {
          border-color: #dedaff;
          background: #f5f3ff;
          color: #5146c8;
        }

        .editor-actions .save-button {
          border-color: #5146e8;
          background: #5146e8;
          color: #fff;
          box-shadow: 0 4px 12px rgba(81, 70, 232, .18);
        }

        .editor-actions .save-button:hover:not(:disabled) {
          border-color: #4034ca;
          background: #4034ca;
        }

        .editor-actions button:disabled {
          cursor: wait;
          opacity: .65;
          transform: none;
          box-shadow: none;
        }

        .editor-loading button {
          padding: 10px 13px;
          border: 1px solid #e0e4ed;
          border-radius: 9px;
          background: #fff;
          color: #343c4d;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .editor-workspace {
          display: grid;
          --left-sidebar-width: 270px;
          --right-sidebar-width: 320px;
          position: relative;
          min-height: 0;
          flex: 1 1 auto;
          grid-template-columns: var(--left-sidebar-width) minmax(0, 1fr) var(--right-sidebar-width);
          gap: 12px;
          align-items: stretch;
          overflow: hidden;
          padding: 12px;
          transition: grid-template-columns 300ms ease;
        }

        .editor-workspace.left-sidebar-collapsed {
          --left-sidebar-width: 0px;
        }

        .editor-workspace.right-sidebar-collapsed {
          --right-sidebar-width: 0px;
        }

        .editor-sidebar,
        .editor-settings,
        .editor-canvas {
          display: block;
          min-width: 0;
          min-height: 0;
          height: 100%;
          border: 1px solid #e6e8f0;
          border-radius: 14px;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          background: #fff;
        }

        .editor-sidebar,
        .editor-settings {
          scrollbar-width: none;
          -ms-overflow-style: none;
          transition: opacity 180ms ease, border-color 180ms ease;
        }

        .editor-panel-toolbar {
          display: flex;
          min-height: 34px;
          align-items: flex-start;
          justify-content: flex-end;
          padding: 6px 8px 0;
        }

        .editor-panel-toolbar.right {
          justify-content: flex-start;
        }

        .editor-panel-collapse {
          display: grid;
          width: 30px;
          height: 30px;
          place-items: center;
          border: 1px solid #e4e7ef;
          border-radius: 8px;
          background: #fff;
          color: #667085;
          cursor: pointer;
          opacity: 0;
          transition: opacity 150ms ease, color 150ms ease, background 150ms ease, border-color 150ms ease;
        }

        .editor-sidebar:hover .editor-panel-collapse,
        .editor-sidebar:focus-within .editor-panel-collapse,
        .editor-settings:hover .editor-panel-collapse,
        .editor-settings:focus-within .editor-panel-collapse,
        .editor-panel-collapse:focus-visible {
          opacity: .85;
        }

        .editor-panel-collapse:hover {
          border-color: #c8c0ff;
          background: #f7f6ff;
          color: #5146e8;
          opacity: 1;
        }

        @media (hover: none) {
          .editor-panel-collapse {
            opacity: .75;
          }
        }

        .editor-panel-reopen {
          position: fixed;
          z-index: 30;
          top: 50%;
          display: grid;
          width: 30px;
          height: 48px;
          place-items: center;
          transform: translateY(-50%);
          border: 1px solid #e0e4ed;
          background: #fff;
          color: #667085;
          box-shadow: 0 3px 12px rgb(31 41 55 / 12%);
          cursor: pointer;
          transition: color 150ms ease, background 150ms ease, box-shadow 150ms ease;
        }

        .editor-panel-reopen.left {
          left: 0;
          border-left: 0;
          border-radius: 0 10px 10px 0;
        }

        .editor-panel-reopen.right {
          right: 0;
          border-right: 0;
          border-radius: 10px 0 0 10px;
        }

        .editor-panel-reopen:hover,
        .editor-panel-reopen:focus-visible {
          background: #f7f6ff;
          color: #5146e8;
          box-shadow: 0 5px 15px rgb(31 41 55 / 16%);
        }

        .editor-sidebar.is-collapsed,
        .editor-settings.is-collapsed {
          width: 0;
          padding: 0;
          border-width: 0;
          border-color: transparent;
          overflow: hidden;
          opacity: 0;
          pointer-events: none;
        }

        .editor-sidebar::-webkit-scrollbar,
        .editor-settings::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }

        .sidebar-heading,
        .settings-heading {
          padding: 18px;
          border-bottom: 1px solid #edf0f5;
        }

        .pagecraft-editor .sidebar-heading {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 5px;
          padding: 18px 16px 14px;
          text-align: left;
        }

        .pagecraft-editor .sidebar-heading p {
          margin: 0;
          color: #485166;
          line-height: 1.4;
        }

        .sidebar-heading p,
        .settings-heading p,
        .canvas-header p {
          margin: 0 0 6px;
          font-size: 11px;
          font-weight: 850;
          letter-spacing: 1px;
        }

        .sidebar-heading span,
        .settings-heading span,
        .canvas-header span {
          color: #7a8497;
          font-size: 11px;
          line-height: 1.5;
        }

        .block-library {
          display: grid;
          gap: 7px;
          padding: 12px;
          margin: 0;
        }

        .settings-tabs {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 5px;
          padding: 10px;
          border-bottom: 1px solid #edf0f5;
          background: #fbfbfe;
        }

        .settings-tab {
          display: flex;
          min-width: 0;
          min-height: 38px;
          align-items: center;
          justify-content: center;
          padding: 7px 5px;
          border: 1px solid transparent;
          border-radius: 9px;
          background: transparent;
          color: #70798b;
          font-size: 11px;
          font-weight: 750;
          line-height: 1.35;
          text-align: center;
          white-space: nowrap;
          cursor: pointer;
          transition: color 180ms ease, background 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
        }

        .settings-tab:hover {
          color: #5146e8;
          background: #f4f2ff;
        }

        .settings-tab.active {
          border-color: #dedaff;
          background: #fff;
          color: #5146e8;
          box-shadow: 0 2px 7px rgba(48, 39, 120, .08);
        }

        .settings-tab:focus-visible {
          outline: 2px solid #8b7de8;
          outline-offset: 2px;
        }

        .settings-tab-panel {
          padding: 4px 0 12px;
          animation: settings-panel-enter 180ms ease both;
        }

        .settings-tab-panel[hidden] {
          display: none;
        }

        @keyframes settings-panel-enter {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .library-block {
          display: flex;
          width: 100%;
          min-width: 0;
          min-height: 52px;
          align-items: center;
          gap: 10px;
          padding: 12px;
          border: 1px solid #e9ebf2;
          border-radius: 10px;
          background: #fff;
          text-align: left;
          cursor: grab;
        }

        .library-block > span:last-child {
          min-width: 0;
        }

        .library-block:hover {
          border-color: #a69bee;
          background: #f8f7ff;
        }

        .library-block[draggable="true"] { cursor: grab; }
        .library-block[draggable="true"]:active { cursor: grabbing; }
        .pagecraft-editor .portfolio-print-block[draggable="true"] { cursor: grab; }
        .pagecraft-editor .portfolio-print-block[draggable="true"]:active { cursor: grabbing; }

        .library-icon {
          display: grid;
          width: 32px;
          height: 32px;
          flex-shrink: 0;
          place-items: center;
          border-radius: 8px;
          background: #f0edff;
          color: #6554d9;
          font-weight: 800;
        }

        .library-block strong,
        .library-block small { display: block; }

        .library-block strong { font-size: 12px; }

        .library-block small {
          margin-top: 3px;
          color: #8790a1;
          font-size: 10px;
        }

        .editor-canvas { overflow-x: hidden; }

        .canvas-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 18px 20px;
          border-bottom: 1px solid #edf0f5;
        }

        .desktop-badge {
          padding: 6px 9px;
          border-radius: 7px;
          background: #f0edff;
          color: #6554d9 !important;
          font-size: 10px !important;
          font-weight: 800;
        }

        .portfolio-preview {
          min-width: 0;
          padding: 18px;
          overflow: hidden;
          background: var(--background-color, #fff);
          color: var(--text-color, #20283a);
        }

        .pagecraft-block {
          position: relative;
          min-width: 0;
          margin-bottom: 20px;
          padding: clamp(16px, 3vw, 30px);
          border: 1px solid #eceef4;
          border-radius: 14px;
          background: var(--surface-color, #fff);
          color: var(--text-color, #20283a);
        }

        .block-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin: -12px -12px 18px;
          padding: 8px;
          border-radius: 8px;
          background: #f4f5fa;
        }

        .block-toolbar strong {
          color: #657084;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: .7px;
        }

        .block-toolbar div {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }

        .block-toolbar button,
        .secondary-action,
        .hero-photo-actions button,
        .project-image-actions button {
          padding: 7px 9px;
          border: 1px solid #e0e4ed;
          border-radius: 7px;
          background: #fff;
          color: #4e586b;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }

        .hero-content {
          display: grid;
          grid-template-columns: minmax(110px, 170px) minmax(0, 1fr);
          align-items: start;
          gap: 24px;
        }

        .hero-photo-area {
          display: grid;
          justify-items: center;
          gap: 10px;
        }

        .hero-profile-image,
        .hero-profile-placeholder {
          width: min(100%, 170px);
          aspect-ratio: 1;
          border-radius: 50%;
          object-fit: cover;
        }

        .hero-profile-placeholder {
          display: grid;
          place-items: center;
          background: #eae7ff;
          color: #6554d9;
          font-size: 54px;
          font-weight: 800;
        }

        .hero-photo-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 5px;
        }

        .hero-text { min-width: 0; }

        .block-label {
          margin: 0 0 12px;
          color: var(--primary-color, #6554d9);
          font-size: 10px;
          font-weight: 850;
          letter-spacing: 1.6px;
        }

        .editor-field {
          display: block;
          min-width: 0;
          margin-bottom: 13px;
        }

        .editor-field > span {
          display: block;
          margin-bottom: 6px;
          color: #7b8496;
          font-size: 10px;
          font-weight: 750;
        }

        .editor-field input,
        .editor-field textarea {
          box-sizing: border-box;
          display: block;
          width: 100%;
          min-width: 0;
          padding: 10px 11px;
          border: 1px solid #e0e4ed;
          border-radius: 8px;
          outline: none;
          background: #fff;
          color: #20283a;
          font: inherit;
          font-size: 12px;
          line-height: 1.6;
        }

        .editor-field input:focus,
        .editor-field textarea:focus {
          border-color: #8b7de8;
          box-shadow: 0 0 0 3px rgb(101 84 217 / 9%);
        }

        .editor-field textarea { resize: vertical; }

        .section-content { min-width: 0; }

        .section-content > .editor-field:first-of-type input {
          font-size: 17px;
          font-weight: 800;
        }

        .skills-list {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-top: 15px;
        }

        .skills-list span {
          padding: 7px 10px;
          border-radius: 7px;
          background: #eeecff;
          color: #5141ba;
          font-size: 11px;
        }

        .project-editor-card {
          display: grid;
          grid-template-columns: minmax(0, 150px) minmax(0, 1fr);
          gap: 15px;
          margin: 18px 0;
          padding: 14px;
          border: 1px solid #e6e8f0;
          border-radius: 12px;
          background: #fff;
        }

        .project-image-preview img,
        .project-image-placeholder {
          display: grid;
          width: 100%;
          aspect-ratio: 4 / 3;
          place-items: center;
          border-radius: 8px;
          object-fit: cover;
        }

        .project-image-placeholder {
          background: #f0f1f6;
          color: #7c8495;
          font-size: 11px;
        }

        .project-editor-fields { min-width: 0; }

        .project-image-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }

        .secondary-action { padding: 10px 13px; }

        .section-heading-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .hide-section-control {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #6b7487;
          font-size: 11px;
        }

        .editor-two-columns {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0 12px;
        }

        .social-link-fields {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0 10px;
          margin-top: 18px;
          padding-top: 16px;
          border-top: 1px solid #eceef4;
        }

        .social-link-fields h4 {
          grid-column: 1 / -1;
          margin: 0 0 12px;
          font-size: 12px;
        }

        .hero-public-links,
        .contact-public-links {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 14px;
        }

        .contact-public-links a,
        .contact-public-links span {
          overflow-wrap: anywhere;
          color: var(--primary-color, #6554d9);
          font-size: 11px;
          font-weight: 700;
          text-decoration: none;
        }

        .settings-section {
          padding: 16px;
          border-bottom: 1px solid #edf0f5;
        }

        .settings-section h3 {
          margin: 0 0 14px;
          font-size: 12px;
        }

        .setting-row {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin: 12px 0;
          font-size: 11px;
        }

        .setting-row span { color: #7a8497; }

        .setting-row strong {
          max-width: 140px;
          overflow-wrap: anywhere;
          text-align: right;
        }

        .theme-options {
          display: grid;
          gap: 8px;
        }

        .theme-option {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 9px;
          border: 1px solid #e4e7ef;
          border-radius: 9px;
          background: #fff;
          text-align: left;
          cursor: pointer;
        }

        .theme-option.active {
          border-color: #6554d9;
          background: #f8f7ff;
        }

        .theme-swatch {
          width: 25px;
          height: 25px;
          flex-shrink: 0;
          border-radius: 7px;
        }

        .theme-option strong { font-size: 11px; }

        .editor-error {
          flex: 0 0 auto;
          margin: 0 12px;
          padding: 9px 12px;
          border-radius: 9px;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .editor-error {
          background: #fff0f0;
          color: #b42318;
        }

        .editor-loading {
          display: grid;
          min-height: 60vh;
          place-content: center;
          justify-items: center;
          gap: 12px;
          padding: 24px;
          color: #525c70;
        }

        .portfolio-footer {
          padding: 18px 8px;
          color: var(--muted-color, #7b8496);
          font-size: 12px;
          text-align: center;
          overflow-wrap: anywhere;
        }

        .preview-mode .editor-sidebar,
        .preview-mode .editor-settings,
        .preview-mode .canvas-header,
        .preview-mode .block-toolbar,
        .preview-mode .no-print {
          display: none !important;
        }

        .preview-mode .editor-workspace {
          display: block;
          max-width: 1050px;
          margin: auto;
        }

        .preview-mode .pagecraft-block { border-color: transparent; }

        @media (min-width: 851px) and (max-width: 1100px) {
          .editor-workspace {
            --left-sidebar-width: 230px;
            --right-sidebar-width: 280px;
            gap: 10px;
            padding: 10px;
          }

          .theme-options {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 850px) {
          .pagecraft-editor {
            height: auto;
            min-height: 100vh;
            overflow: visible;
          }

          .editor-navbar {
            align-items: center;
            padding: 12px;
          }

          .editor-header-left {
            flex: 1 1 100%;
          }

          .editor-title strong {
            max-width: calc(100vw - 90px);
          }

          .editor-actions {
            display: grid;
            width: 100%;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 6px;
          }

          .editor-actions button {
            min-width: 0;
            min-height: 38px;
            gap: 5px;
            padding: 8px 6px;
            font-size: 11px;
          }

          .editor-save-status {
            grid-column: 1 / -1;
            justify-self: end;
          }

          .editor-workspace {
            display: flex;
            min-height: calc(100vh - 70px);
            flex: 0 0 auto;
            flex-direction: column;
            overflow: visible;
            padding: 10px;
          }

          .editor-sidebar,
          .editor-settings,
          .editor-canvas {
            position: static;
            width: 100%;
            height: auto;
            min-height: 0;
            flex: 0 0 auto;
            max-height: none;
            overflow: visible;
            box-sizing: border-box;
          }

          .editor-workspace.left-sidebar-collapsed .editor-sidebar,
          .editor-workspace.right-sidebar-collapsed .editor-settings {
            display: none;
          }

          .block-library {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .hero-content,
          .project-editor-card {
            grid-template-columns: 1fr;
          }

          .hero-photo-area { justify-items: start; }

          .hero-profile-image,
          .hero-profile-placeholder {
            width: 112px;
          }

          .project-image-preview { max-width: 230px; }

          .social-link-fields,
          .editor-two-columns {
            grid-template-columns: 1fr;
          }

          .theme-options {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 420px) {
          .editor-actions {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        /* Layout safety: keep every portfolio section and its form controls full-width.
           These rules are scoped to the editor so they do not alter the 13 template designs. */
        .pagecraft-editor,
        .pagecraft-editor *,
        .pagecraft-editor *::before,
        .pagecraft-editor *::after {
          box-sizing: border-box;
        }

        .pagecraft-editor .editor-canvas,
        .pagecraft-editor .portfolio-preview {
          width: 100%;
          min-width: 0;
          max-width: 100%;
        }

        .pagecraft-editor .portfolio-preview > div,
        .pagecraft-editor .portfolio-preview > div > .pagecraft-block,
        .pagecraft-editor .portfolio-preview .pagecraft-block,
        .pagecraft-editor .pagecraft-block > .section-content,
        .pagecraft-editor .pagecraft-block > .hero-content {
          min-width: 0;
          max-width: 100%;
        }

        .pagecraft-editor .portfolio-preview > div {
          display: block;
          width: 100%;
        }

        .pagecraft-editor .pagecraft-block {
          display: block;
          width: 100%;
        }

        .pagecraft-editor .editor-field,
        .pagecraft-editor .editor-field input,
        .pagecraft-editor .editor-field textarea {
          box-sizing: border-box;
          width: 100%;
          max-width: 100%;
          min-width: 0;
        }

        .pagecraft-editor .section-content > .editor-field,
        .pagecraft-editor .hero-text > .editor-field,
        .pagecraft-editor .project-editor-fields > .editor-field {
          display: block;
          width: 100%;
        }

        .pagecraft-editor .editor-two-columns,
        .pagecraft-editor .social-link-fields,
        .pagecraft-editor .project-editor-card {
          min-width: 0;
        }

        @media (max-width: 850px) {
          .pagecraft-editor .editor-workspace {
            display: flex;
            flex-direction: column;
          }

          .pagecraft-editor .settings-tab {
            font-size: 11px;
          }

          .pagecraft-editor .editor-sidebar,
          .pagecraft-editor .editor-canvas,
          .pagecraft-editor .editor-settings {
            width: 100%;
            max-width: 100%;
          }

          .pagecraft-editor .hero-content,
          .pagecraft-editor .project-editor-card {
            grid-template-columns: minmax(0, 1fr);
          }

          .pagecraft-editor .editor-two-columns,
          .pagecraft-editor .social-link-fields {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        /* Correct canvas flow: sections must be siblings in a vertical stack. */
        .pagecraft-editor .portfolio-preview {
          display: flex !important;
          flex-direction: column !important;
          align-items: stretch !important;
          justify-content: flex-start !important;
          gap: 0 !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: 100% !important;
        }

        .pagecraft-editor .portfolio-preview > .portfolio-print-block,
        .pagecraft-editor .portfolio-preview > .empty-preview {
          position: relative !important;
          inset: auto !important;
          float: none !important;
          flex: 0 0 auto !important;
          align-self: stretch !important;
          display: block !important;
          width: 100% !important;
          min-width: 0 !important;
          max-width: 100% !important;
          margin: 0 0 20px !important;
          transform: none !important;
          clear: both !important;
        }

        .pagecraft-editor .portfolio-preview > .empty-preview {
          position: relative !important;
          width: 100% !important;
          max-width: 100% !important;
          flex: 0 0 auto !important;
        }

        /* Interactive fields must remain clickable inside draggable section wrappers. */
        .pagecraft-editor:not(.preview-mode) .portfolio-preview input,
        .pagecraft-editor:not(.preview-mode) .portfolio-preview textarea,
        .pagecraft-editor:not(.preview-mode) .portfolio-preview select,
        .pagecraft-editor:not(.preview-mode) .portfolio-preview button,
        .pagecraft-editor:not(.preview-mode) .portfolio-preview a,
        .pagecraft-editor:not(.preview-mode) .portfolio-preview label {
          pointer-events: auto;
          user-select: text;
          -webkit-user-select: text;
        }

        .pagecraft-editor .pagecraft-block .block-toolbar {
          position: relative !important;
          inset: auto !important;
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 8px !important;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 0 18px !important;
        }

        .pagecraft-editor .pagecraft-block .block-toolbar > div {
          display: flex !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          gap: 6px !important;
          max-width: 100% !important;
        }

        .pagecraft-editor .pagecraft-block .section-content,
        .pagecraft-editor .pagecraft-block .hero-content,
        .pagecraft-editor .pagecraft-block .hero-text,
        .pagecraft-editor .pagecraft-block .hero-photo-area {
          min-width: 0 !important;
          max-width: 100% !important;
        }

        
        
@media print {
  @page { size: A4; margin: 0; }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    height: auto !important;
    overflow: visible !important;
    background: transparent !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .editor-navbar, .editor-sidebar, .editor-settings, .canvas-header,
  .block-toolbar, .no-print, .editor-status, .editor-error {
    display: none !important;
  }
  .pagecraft-editor, .editor-workspace, .editor-canvas, .portfolio-preview {
    display: block !important;
    width: 100% !important;
    max-width: none !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    box-shadow: none !important;
  }
  .portfolio-preview, .portfolio-preview * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .pagecraft-block { break-inside: avoid; page-break-inside: avoid; }
  .print-field-value {
    display: block !important;
    white-space: pre-wrap !important;
    overflow-wrap: anywhere !important;
    color: inherit !important;
    font: inherit !important;
  }
  img { max-width: 100% !important; }
}
      `}</style>

      {previewMode ? (
        <>
          <div className="preview-exit-bar no-print">
            <button type="button" onClick={() => setPreviewMode(false)}>
              Exit Preview
            </button>
          </div>
          <PortfolioView portfolio={livePreviewPortfolio} />
        </>
      ) : (
        <>
      <header className="editor-navbar no-print">
        <div className="editor-header-left">
          <button
            type="button"
            className="editor-back-button"
            onClick={() => navigate("/dashboard")}
            aria-label="Back to Dashboard"
            title="Back to Dashboard"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <div className="editor-title">
          <strong>{portfolio.title || "My Portfolio"}</strong>
          </div>
        </div>

        <div className="editor-actions">
          {(saving || notice) && (
            <span
              className={`editor-save-status ${saving ? "is-saving" : ""}`}
              role="status"
              aria-live="polite"
              title={notice}
            >
              {saving
                ? "Saving"
                : /saved/i.test(notice)
                  ? "Saved"
                  : notice}
            </span>
          )}

          <button
            type="button"
            onClick={() => setPreviewMode((value) => !value)}
            aria-label="Preview portfolio"
          >
            <Eye size={16} aria-hidden="true" />
            <span>Preview</span>
          </button>

          <button type="button" onClick={exportPdf} aria-label="Export PDF">
            <FileDown size={16} aria-hidden="true" />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            className="publish-button"
            onClick={publishPortfolio}
            disabled={publishing || saving}
          >
            <Globe2 size={16} aria-hidden="true" />
            <span>{publishing ? "Publishing..." : "Publish"}</span>
          </button>

          <button
            type="button"
            className="save-button"
            onClick={savePortfolio}
            disabled={saving || publishing}
          >
            <Save size={16} aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </header>

      <input
        ref={profilePhotoInput}
        className="no-print"
        type="file"
        accept="image/*"
        hidden
        onChange={(event) =>
          handleImageUpload(event, { kind: "profile" })
        }
      />

      <input
        ref={projectPhotoInput}
        className="no-print"
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          if (photoTarget) {
            handleImageUpload(event, photoTarget);
          }
          setPhotoTarget(null);
        }}
      />

      {error && <div className="editor-error no-print">{error}</div>}

      <div
        className={`editor-workspace${leftSidebarOpen ? "" : " left-sidebar-collapsed"}${rightSidebarOpen ? "" : " right-sidebar-collapsed"}`}
      >
        <aside
          className={`editor-sidebar no-print${leftSidebarOpen ? "" : " is-collapsed"}`}
          aria-hidden={!leftSidebarOpen}
          inert={!leftSidebarOpen}
        >
        <div className="editor-panel-toolbar">
          <button
            type="button"
            className="editor-panel-collapse"
            onClick={() => setLeftSidebarOpen(false)}
            aria-label="Collapse left sidebar"
            title="Collapse left sidebar"
          >
            <PanelLeftClose size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="portfolio-completion no-print">
          <div className="completion-header">
            <h3>Portfolio Strength</h3>

            <strong style={{ color: scoreColor }}>
              {score}%
            </strong>
          </div>

          <div
            className="completion-track"
            role="progressbar"
            aria-label="Portfolio completeness"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="completion-fill"
              style={{
                width: `${score}%`,
                backgroundColor: scoreColor
              }}
            />
          </div>

          <p className="completion-message">
            {score === 100
              ? "All recommended sections are complete!"
              : "Complete the remaining sections to strengthen your portfolio."}
          </p>

          <div className="completion-checklist">
            {sections.map((section) => (
              <div
                key={section.name}
                className={`completion-item ${
                  section.completed ? "completed" : ""
                }`}
              >
                <span>{section.completed ? "✓" : "○"}</span>
                {section.name}
              </div>
            ))}
          </div>
        </div>
          <div className="sidebar-heading">
            <p>BLOCK LIBRARY</p>
            <span>Add sections to your portfolio</span>
          </div>

          <div className="block-library">
            {[
              ["hero", Sparkles, "Hero"],
              ["about", UserRound, "About Me"],
              ["skills", Wrench, "Skills"],
              ["projects", FolderKanban, "Projects"],
              ["experience", Briefcase, "Experience"],
              ["contact", Mail, "Contact"]
            ].map(([type, Icon, title]) => (
              <button
                type="button"
                className="library-block"
                key={type}
                onClick={() => addBlock(type)}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("pagecraft/new-type", type);
                  event.dataTransfer.effectAllowed = "copy";
                }}
              >
                <span className="library-icon"><Icon size={17} aria-hidden="true" /></span>
                <span>
                  <strong>{title}</strong>
                  <small>Click to add section</small>
                </span>
              </button>
            ))}
          </div>
        </aside>
        {!leftSidebarOpen && (
          <button
            type="button"
            className="editor-panel-reopen left no-print"
            onClick={() => setLeftSidebarOpen(true)}
            aria-label="Expand left sidebar"
            title="Expand left sidebar"
          >
            <PanelLeftOpen size={17} aria-hidden="true" />
          </button>
        )}

        <main className="editor-canvas">
          <div className="canvas-header no-print">
            <div>
              <p>PORTFOLIO CANVAS</p>
              <span>Edit your content directly in the canvas</span>
            </div>
            <span className="desktop-badge">{blocks.length} sections</span>
          </div>

          <div
            className={`portfolio-preview ${
              design ? `pagecraft-theme-${design.id}` : ""
            } pagecraft-template-${profile.profession || "legacy"}`}
            style={{
              "--primary-color": templateTheme.primary || "#6554d9",
              "--secondary-color": templateTheme.secondary || "#eae7ff",
              "--background-color": templateTheme.background || "#fff",
              "--surface-color": templateTheme.surface || "#fff",
              "--text-color": templateTheme.text || "#20283a",
              "--muted-color": templateTheme.muted || "#7b8496",
              "--portfolio-radius": templateTheme.radius || "14px"
            }}
            onDragOver={(event) => {
              event.preventDefault();
              // Allow drops on the blank canvas area to append new sections.
              if (event.dataTransfer.types.includes("pagecraft/new-type")) {
                event.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();

              const type = event.dataTransfer.getData("pagecraft/new-type");
              if (type) addBlock(type);
            }}
          >
            {blocks.length === 0 ? (
              <div className="empty-preview">
                <h2>Start building your portfolio</h2>
                <p>
                  Add a hero section, introduce yourself, showcase your work
                  and provide contact links.
                </p>
                <button
                  type="button"
                  className="secondary-action no-print"
                  onClick={() => addBlock("hero")}
                >
                  + Add hero section
                </button>
              </div>
            ) : (
              blocks
                .filter(
                  (block) =>
                    !(block.type === "experience" && block.data?.hidden)
                )
                .map((block) => (
                  <div
  key={block.id}
  className="portfolio-print-block"
  draggable={!previewMode}
  onDragStart={(event) => {
    if (
      event.target.closest(
        "input, textarea, select, button, a, label, [contenteditable='true']"
      )
    ) {
      event.preventDefault();
      return;
    }
    onBlockDragStart(event, block.id);
  }}
  
onDragOver={handleBlockDragOver}
onDrop={(event) => onBlockDrop(event, block.id)}

  onClick={() => setActiveBlockId(block.id)}
  style={
    activeBlockId === block.id && !previewMode
      ? {
          outline: "2px solid #b5abf5",
          outlineOffset: "2px",
          borderRadius: "14px"
        }
      : {}
  }
>
  {renderBlock(block)}
</div>
                ))
            )}

            <footer className="portfolio-footer">
              {profile.footer ||
                blocks.find((block) => block.type === "contact")?.data
                  ?.footerText ||
                "Thank you for visiting my portfolio."}
              <span> · Built with PageCraft</span>
            </footer>
          </div>
        </main>

        <aside
          className={`editor-settings no-print${rightSidebarOpen ? "" : " is-collapsed"}`}
          aria-hidden={!rightSidebarOpen}
          inert={!rightSidebarOpen}
        >
          <div className="editor-panel-toolbar right">
            <button
              type="button"
              className="editor-panel-collapse"
              onClick={() => setRightSidebarOpen(false)}
              aria-label="Collapse right sidebar"
              title="Collapse right sidebar"
            >
              <PanelRightClose size={17} aria-hidden="true" />
            </button>
          </div>
          <div className="settings-tabs" role="tablist" aria-label="Portfolio settings">
            {SETTINGS_TABS.map((tab) => (
              <button
                type="button"
                key={tab.id}
                id={`settings-tab-${tab.id}`}
                data-settings-tab={tab.id}
                role="tab"
                aria-controls={`settings-panel-${tab.id}`}
                aria-selected={activeSettingsTab === tab.id}
                tabIndex={activeSettingsTab === tab.id ? 0 : -1}
                className={activeSettingsTab === tab.id ? "settings-tab active" : "settings-tab"}
                onClick={() => setActiveSettingsTab(tab.id)}
                onKeyDown={handleSettingsTabKeyDown}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            id="settings-panel-details"
            role="tabpanel"
            aria-labelledby="settings-tab-details"
            className="settings-tab-panel"
            hidden={activeSettingsTab !== "details"}
          >
            <div className="settings-section">
              <h3>Portfolio details</h3>

              <div className="setting-row">
                <span>Name</span>
                <strong>{portfolio.title || "My Portfolio"}</strong>
              </div>

              <div className="setting-row">
                <span>Status</span>
                <strong>{portfolio.published ? "Published" : "Draft"}</strong>
              </div>

              {portfolio.slug && (
                <div className="setting-row">
                  <span>Public slug</span>
                  <strong>{portfolio.slug}</strong>
                </div>
              )}
            </div>

            <div className="settings-section">
              <h3>Choose a theme</h3>

              <div className="theme-options">
                {themeOptions.map((theme) => (
                  <button
                    type="button"
                    key={theme.id}
                    className={
                      themeId === theme.id
                        ? "theme-option active"
                        : "theme-option"
                    }
                    onClick={() => setThemeId(theme.id)}
                  >
                    <span
                      className="theme-swatch"
                      style={{ background: theme.color }}
                    />
                    <strong>{theme.name}</strong>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            id="settings-panel-profile"
            role="tabpanel"
            aria-labelledby="settings-tab-profile"
            className="settings-tab-panel"
            hidden={activeSettingsTab !== "profile"}
          >
            <div className="settings-section">
              <h3>Profile information</h3>

              {renderField("Profession", profile.profession, (value) =>
                setProfile((current) => ({
                  ...current,
                  profession: value
                }))
              )}

              {renderField("Footer text", profile.footer, (value) =>
                setProfile((current) => ({
                  ...current,
                  footer: value
                }))
              )}
            </div>
          </div>

          <div
            id="settings-panel-actions"
            role="tabpanel"
            aria-labelledby="settings-tab-actions"
            className="settings-tab-panel settings-actions-panel"
            hidden={activeSettingsTab !== "actions"}
          >
            <div className="settings-section">
              <h3>Quick actions</h3>

              <button
                type="button"
                className="secondary-action"
                onClick={() => addBlock("projects")}
              >
                + Add a project
              </button>

              <button
                type="button"
                className="secondary-action"
                onClick={() => addBlock("experience")}
              >
                + Add experience
              </button>

              <button
                type="button"
                className="secondary-action"
                onClick={() => addBlock("contact")}
              >
                + Add contact section
              </button>
            </div>
          </div>
        </aside>
        {!rightSidebarOpen && (
          <button
            type="button"
            className="editor-panel-reopen right no-print"
            onClick={() => setRightSidebarOpen(true)}
            aria-label="Expand right sidebar"
            title="Expand right sidebar"
          >
            <PanelRightOpen size={17} aria-hidden="true" />
          </button>
        )}
      </div>
        </>
      )}
    </div>
  );
}
