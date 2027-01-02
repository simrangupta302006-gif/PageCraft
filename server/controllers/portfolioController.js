
const Portfolio = require("../models/Portfolio");

const PUBLIC_PROOF_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_PUBLIC_PROOF_BYTES = 5 * 1024 * 1024;

const isValidPublicProof = (proof) => {
  if (
    !proof ||
    !PUBLIC_PROOF_TYPES.has(proof.type) ||
    typeof proof.data !== "string"
  ) {
    return false;
  }

  const prefix = `data:${proof.type};base64,`;
  if (!proof.data.startsWith(prefix)) return false;

  const base64 = proof.data.slice(prefix.length);
  if (
    !base64 ||
    base64.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      base64
    )
  ) {
    return false;
  }

  return Buffer.byteLength(base64, "base64") <= MAX_PUBLIC_PROOF_BYTES;
};

const sanitizePublicContent = (content) => {
  if (!content || !Array.isArray(content.blocks)) return content;

  return {
    ...content,
    blocks: content.blocks.map((block) => {
      if (block?.type !== "experience" || !block.data?.experienceProof) {
        return block;
      }

      const data = { ...block.data };
      const proof = data.experienceProof;
      if (
        data.hidden ||
        proof.showPublicly !== true ||
        !isValidPublicProof(proof)
      ) {
        delete data.experienceProof;
      } else {
        const extension =
          proof.type === "application/pdf"
            ? "pdf"
            : proof.type === "image/jpeg"
              ? "jpg"
              : proof.type.slice("image/".length);
        data.experienceProof = {
          type: proof.type,
          data: proof.data,
          name: `experience-proof.${extension}`,
          showPublicly: true,
        };
      }

      return { ...block, data };
    }),
  };
};

const createPortfolio = async (req, res) => {
  try {
    const { title, theme } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const slug = `${slugBase}-${Date.now()}`;

    const portfolio = await Portfolio.create({
      userId: req.userId,
      title,
      slug,
      theme: theme || "default",
      content: { blocks: [] },
    });

    return res.status(201).json(portfolio);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create portfolio",
      error: error.message,
    });
  }
};

const getMyPortfolios = async (req, res) => {
  try {
    const portfolios = await Portfolio.find({
      userId: req.userId,
    }).sort({ createdAt: -1 });

    return res.json(portfolios);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch portfolios",
      error: error.message,
    });
  }
};

const duplicatePortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!portfolio) {
      return res.status(404).json({
        message: "Portfolio not found",
      });
    }

    const title = `Copy of ${portfolio.title}`;
    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const duplicate = await Portfolio.create({
      userId: req.userId,
      title,
      slug: `${slugBase}-${Date.now()}`,
      theme: portfolio.theme,
      content: portfolio.content,
    });

    return res.status(201).json(duplicate);
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid portfolio ID",
      });
    }

    return res.status(500).json({
      message: "Failed to duplicate portfolio",
      error: error.message,
    });
  }
};

const deletePortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!portfolio) {
      return res.status(404).json({
        message: "Portfolio not found",
      });
    }

    return res.json({
      message: "Portfolio deleted successfully",
      id: portfolio._id,
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid portfolio ID",
      });
    }

    return res.status(500).json({
      message: "Failed to delete portfolio",
      error: error.message,
    });
  }
};

const updatePortfolio = async (req, res) => {
  try {
    const { title, theme, content } = req.body;

    if (
      title === undefined &&
      theme === undefined &&
      content === undefined
    ) {
      return res.status(400).json({
        message:
          "At least one portfolio field (title, theme, or content) is required",
      });
    }

    const portfolio = await Portfolio.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!portfolio) {
      return res.status(404).json({
        message: "Portfolio not found",
      });
    }

    if (typeof title === "string" && title.trim()) {
      portfolio.title = title.trim();
    }

    if (typeof theme === "string" && theme.trim()) {
      portfolio.theme = theme.trim();
    }

    if (content !== undefined) {
      portfolio.content = content;
    }

    await portfolio.save();

    return res.json(portfolio);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update portfolio",
      error: error.message,
    });
  }
};

const publishPortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!portfolio) {
      return res.status(404).json({
        message: "Portfolio not found",
      });
    }

    portfolio.published = true;
    await portfolio.save();

    return res.json(portfolio);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to publish portfolio",
      error: error.message,
    });
  }
};

const getPublicPortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({
      slug: req.params.slug,
      published: true,
    }).select("title slug content theme published createdAt updatedAt");

    if (!portfolio) {
      return res.status(404).json({
        message: "Portfolio not found",
      });
    }

    const publicPortfolio = portfolio.toObject();
    publicPortfolio.content = sanitizePublicContent(publicPortfolio.content);

    return res.json(publicPortfolio);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch public portfolio",
      error: error.message,
    });
  }
};

module.exports = {
  createPortfolio,
  getMyPortfolios,
  duplicatePortfolio,
  deletePortfolio,
  updatePortfolio,
  publishPortfolio,
  getPublicPortfolio,
  sanitizePublicContent,
};
