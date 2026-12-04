document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("portfolio-form");
  const statusEl = document.getElementById("status");
  const statusEl2 = document.getElementById("status2");
  const saveBtn = document.getElementById("save-portfolio-btn");
  const topBtn = document.getElementById("top-save-portfolio-btn");
  const selector = document.getElementById("portfolio-selector");

  if (!form) return;

  const preview = document.getElementById("image-preview");
  const fileInput = form.querySelector('[name="image"]');

  function setStatus(msg, isError = false) {
    [statusEl, statusEl2].forEach((el) => {
      if (!el) return;
      el.textContent = msg;
      el.style.color = isError ? "#f87171" : "#38bdf8";
    });
  }

  function setSavingState(isSaving, label = "Saving...") {
    [saveBtn, topBtn].forEach((btn) => {
      if (!btn) return;
      btn.disabled = isSaving;
      btn.textContent = isSaving ? label : "Save Portfolio";
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Failed to read image file."));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Compress & convert image file to WebP under 800KB before uploading
   * @param {File} file
   * @returns {Promise<string>} base64 data URI
   */
  async function compressImageToWebP(file, maxBytes = 800 * 1024) {
    if (file.type === "image/svg+xml") {
      return readFileAsDataUrl(file);
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Could not decode selected image."));
        image.src = objectUrl;
      });

      const maxDim = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return readFileAsDataUrl(file);

      ctx.drawImage(img, 0, 0, width, height);

      const qualities = [0.85, 0.72, 0.58, 0.45, 0.35];
      let dataUrl = canvas.toDataURL("image/webp", qualities[0]);
      for (let i = 1; i < qualities.length && dataUrl.length * 0.75 > maxBytes; i++) {
        dataUrl = canvas.toDataURL("image/webp", qualities[i]);
      }

      return dataUrl;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  /**
   * Upload compressed image to Cloudinary via server endpoint
   * @param {File} file
   * @returns {Promise<string>}
   */
  async function uploadImage(file) {
    setStatus("Optimizing & uploading image...");
    setSavingState(true, "Uploading...");

    const dataUri = await compressImageToWebP(file);
    const res = await fetch("/api/upload-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataUri, filename: file.name }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.secure_url) {
      throw new Error(data.error || "Image upload to Cloudinary failed.");
    }
    return data.secure_url;
  }

  /**
   * Collect form values into payload
   */
  async function getFormPayload() {
    const title = form.elements["name"] ? form.elements["name"].value.trim() : "";
    const description = form.elements["description"] ? form.elements["description"].value.trim() : "";
    const category = form.elements["category"] ? form.elements["category"].value.trim() : "";

    const projectLinkInput =
      document.getElementById("project_link") ||
      document.getElementById("live_url") ||
      document.getElementById("url") ||
      form.elements["project_link"] ||
      form.elements["live_url"] ||
      form.elements["url"] ||
      document.querySelector('input[name="project_link"]') ||
      document.querySelector('input[name="live_url"]');

    const projectLinkVal = projectLinkInput ? projectLinkInput.value.trim() : "";

    const githubInput =
      document.getElementById("github_link") ||
      document.getElementById("github_url") ||
      document.getElementById("github") ||
      form.elements["github_link"] ||
      form.elements["github_url"] ||
      form.elements["github"] ||
      document.querySelector('input[name="github_link"]') ||
      document.querySelector('input[name="github_url"]');

    const githubLinkVal = githubInput ? githubInput.value.trim() : "";

    if (!title || !description) {
      throw new Error("Project name and description are required.");
    }
    if (!category) {
      throw new Error("Please select a category.");
    }

    const editingId = form.dataset.editingId;
    const isEdit = Boolean(editingId && editingId !== "undefined" && editingId !== "new");
    let image_url = isEdit
      ? (form.dataset.existingImage || "")
      : (form.dataset.existingImage || "/images/project-images/no-image-placeholder.webp");

    const file = fileInput?.files?.[0];
    if (file) {
      image_url = await uploadImage(file);
    }

    return {
      title,
      description,
      category: category || "PROJECT",
      project_link: projectLinkVal || "#",
      live_url: projectLinkVal || "#",
      github_link: githubLinkVal || "#",
      github_url: githubLinkVal || "#",
      image_url,
    };
  }

  /**
   * Send payload to server
   */
  async function savePortfolio(payload) {
    setStatus("Saving portfolio...");
    setSavingState(true, "Saving...");

    const editingId = form.dataset.editingId;
    const isEdit = Boolean(editingId && editingId !== "undefined" && editingId !== "new");

    const endpoint = isEdit
      ? `/api/updatePortfolio?id=${encodeURIComponent(editingId)}`
      : "/api/createPortfolio";
    const method = isEdit ? "PUT" : "POST";

    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.error || "Portfolio save failed.");

    return { isEdit, portfolio: result.portfolio };
  }

  /**
   * Re-fetch portfolios with cache-busting and refresh selector
   */
  async function refreshPortfolioSelector() {
    try {
      localStorage.removeItem("portfolio_cache_v1");
      const res = await fetch(`/api/get-portfolios?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const freshList = await res.json();
      if (Array.isArray(freshList) && freshList.length > 0) {
        localStorage.setItem(
          "portfolio_cache_v1",
          JSON.stringify({ data: freshList, timestamp: Date.now() })
        );
        if (selector) {
          selector.innerHTML =
            `<option value="new">➕ Create New Portfolio</option>` +
            freshList.map((p) => `<option value="${p.id}">✏️ ${p.title}</option>`).join("");
          selector.value = "new";
        }
      }
    } catch (err) {
      console.warn("Could not refresh portfolio list after save:", err);
    }
  }

  /**
   * Reset form + placeholder image
   */
  function resetForm() {
    form.reset();
    delete form.dataset.editingId;
    delete form.dataset.existingImage;

    if (preview) {
      preview.src = "/images/project-images/no-image-placeholder.webp";
      preview.alt = "No Image";
      preview.style.display = "block";
    }

    if (fileInput) fileInput.value = "";
    if (selector) selector.value = "new";
  }

  // --- Form submit handler ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setSavingState(true, "Saving...");
    setStatus("Processing portfolio...");

    try {
      const payload = await getFormPayload();
      const { isEdit, portfolio: savedPortfolio } = await savePortfolio(payload);

      if (savedPortfolio?.image_url && preview) {
        preview.src = savedPortfolio.image_url;
        form.dataset.existingImage = savedPortfolio.image_url;
      }

      await refreshPortfolioSelector();
      resetForm();

      const msg = isEdit
        ? "✅ Portfolio updated successfully!"
        : "✅ Portfolio created successfully!";
      setStatus(msg, false);
    } catch (err) {
      console.error("Portfolio save error:", err);
      setStatus("❌ " + (err.message || "Failed to save portfolio."), true);
    } finally {
      setSavingState(false);
    }
  });

  // --- Top save button triggers form submit ---
  if (topBtn) {
    topBtn.addEventListener("click", (e) => {
      e.preventDefault();
      form.requestSubmit();
    });
  }

  // --- Image preview logic ---
  if (fileInput && preview) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) {
        preview.src = URL.createObjectURL(file);
        preview.style.display = "block";
      } else if (form.dataset.existingImage) {
        preview.src = form.dataset.existingImage;
        preview.style.display = "block";
      } else {
        preview.src = "/images/project-images/no-image-placeholder.webp";
        preview.style.display = "block";
      }
    });
  }
});
