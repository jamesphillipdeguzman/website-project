document.addEventListener("DOMContentLoaded", () => {
  const portfolios = [
    {
      id: "P1",
      pTitle: "Place page",
      fileName: "place.html",
      sourceImg: "/images/project-images/portfolio-1.webp",
      description:
        "This website portfolio uses picture and srcset in order to load different picture sizes. The site is about my dream destination, Banaue Rice Terraces in the Philippines!",
      imageURL: "https://jamesphillipdeguzman.github.io/wdd131/place.html",
    },
    {
      id: "P2",
      pTitle: "WDD131 home page",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-2.webp",
      description:
        "This is a simple HTML personal homepage I've created for my course Dynamic Web Fundamentals (WDD131) in BYU-Idaho Spring Semester 2024.",
      imageURL: "https://jamesphillipdeguzman.github.io/wdd131/index.html",
    },
    {
      id: "P3",
      pTitle: "Filtered temples page",
      fileName: "filtered-temples.html",
      sourceImg: "/images/project-images/portfolio-3.webp",
      description:
        "This website portfolio uses filtering of array objects in JavaScript.",
      imageURL:
        "https://jamesphillipdeguzman.github.io/wdd131/filtered-temples.html",
    },
    {
      id: "P4",
      pTitle: "Unfiltered temples page",
      fileName: "temples.html",
      sourceImg: "/images/project-images/portfolio-4.webp",
      description:
        "This website portfolio is the beta version of the Filtered Temples page.",
      imageURL: "https://jamesphillipdeguzman.github.io/wdd131/temples.html",
    },
    {
      id: "P5",
      pTitle: "Holy grail layout (practice)",
      fileName: "holy-grail-layout-flex.html",
      sourceImg: "/images/project-images/portfolio-5.webp",
      description:
        "This is only a practice website to create my first holy grail layout in HTML.",
      imageURL:
        "https://jamesphillipdeguzman.github.io/wdd131/csspractice/holy-grail-layout-flex.html",
    },
    {
      id: "P6",
      pTitle: "Whitewater rafting site (WDD130)",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-6.webp",
      description:
        "This website portfolio is my project in Web Fundamentals (WDD130).",
      imageURL: "https://jamesphillipdeguzman.github.io/wdd130/wwr/index.html",
    },
    {
      id: "P7",
      pTitle: "Course Home Page (WDD231)",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-7.webp",
      description: "This is my course home page (WDD231).",
      imageURL: "https://jamesphillipdeguzman.github.io/wdd231/index.html",
    },
    {
      id: "P8",
      pTitle: "Chamber Home Page (WDD231)",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-8.webp",
      description: "This is the Iloilo Chamber home page (WDD231).",
      imageURL:
        "https://jamesphillipdeguzman.github.io/wdd231/chamber/index.html",
    },
    {
      id: "P9",
      pTitle: "Quote Vitamins",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-9.webp",
      description: "My final project in WDD231.",
      imageURL:
        "https://jamesphillipdeguzman.github.io/wdd231/web-project/index.html",
    },
    {
      id: "P10",
      pTitle: "SleepOutside (WDD330-Team Project)",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-10.webp",
      description:
        "SleepOutside is an e-commerce website that sells outdoor camping gears. This is our team project in WDD330.",
      imageURL: "https://sleepoutside2.netlify.app/",
    },
    {
      id: "P11",
      pTitle: "Foodexer (WDD330)",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-11.webp",
      description: "This is my final project in WDD330 - Food and Exercise API",
      imageURL: "https://foodexer.netlify.app/",
    },
    {
      id: "P12",
      pTitle: "Ralteen Fiel",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-12.webp",
      description: "A mystery game web app about Ralteen Fiel",
      imageURL: "https://ralteenfiel.netlify.app/",
    },
    {
      id: "P13",
      pTitle: "Deeday",
      fileName: "index.html",
      sourceImg: "/images/project-images/portfolio-13.webp",
      description: "Family Birthday Tracker App",
      imageURL: "https://deeday.netlify.app/",
    },
    {
      id: "P14",
      pTitle: "Simple POS API (CSE341)",
      fileName: "app.js",
      sourceImg: "/images/project-images/portfolio-14.webp",
      description: "My First API project",
      imageURL: "https://simple-pos-api.netlify.app/",
    },
    {
      id: "P15",
      pTitle: "Store POS API (CSE341-Team Project)",
      fileName: "app.js",
      sourceImg: "/images/project-images/portfolio-15.webp",
      description: "My Full Store API team project in CSE341",
      imageURL: "https://store-pos-api.netlify.app/",
    },
    {
      id: "P16",
      pTitle: "CSE Motors (CSE340-Web Backend Dev)",
      fileName: "app.js",
      sourceImg: "/images/project-images/portfolio-16.webp",
      description: "Backend web project in CSE340",
      imageURL: "https://cse340-backend-ogrs.onrender.com/",
    },
  ];

  const dynamicPortfolio =
    document.querySelector("#portfolio-select") ||
    document.querySelector("#dynamic-product");
  const reviewForm = document.querySelector("#review-form");
  const reviewBtn = document.querySelector("#review-btn");
  const submitDisplay = document.querySelector("#submit-count");
  const ratingLabelEl = document.querySelector("#rating-label");
  const dateInput = document.querySelector("#date-installed");
  let activePortfolios = [...portfolios];

  const RATING_LABELS = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Exceptional",
  };
  const touchedFields = new Set();
  let hasSubmitted = false;

  function setSubmitButtonState(disabled, label) {
    if (!reviewBtn) return;
    reviewBtn.disabled = disabled;
    if (label) {
      if (reviewBtn.tagName === "INPUT") reviewBtn.value = label;
      else reviewBtn.textContent = label;
    }
  }

  function optimizePreviewImage(url) {
    if (!url || typeof url !== "string") return "/images/project-images/portfolio-1.webp";
    if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
      if (!url.includes("/f_auto") && !url.includes("/q_auto")) {
        return url.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_800,c_limit/");
      }
    }
    return url;
  }

  function getTodayLocalISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // Auto-populate Date field with today's date (YYYY-MM-DD)
  if (dateInput && !dateInput.value) {
    dateInput.value = getTodayLocalISO();
  }

  function mapPortfolioItems(data) {
    return data.map((item) => ({
      id: item.id,
      pTitle: item.title || item.pTitle,
      title: item.title || item.pTitle,
      category: item.category || "PROJECT",
      sourceImg: item.image_url || item.sourceImg,
      imageURL: item.project_link || item.live_url || item.imageURL,
      description: item.description,
    }));
  }

  // Fetch real-time portfolio list if available, using localStorage cache first
  async function loadPortfolioData() {
    try {
      const cachedRaw = localStorage.getItem("portfolio_cache_v1");
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && Array.isArray(parsed.data) && parsed.data.length > 0) {
          activePortfolios = mapPortfolioItems(parsed.data);
          populateDropdown();
        }
      }
    } catch {
      // Ignore cache read error
    }

    try {
      const res = await fetch("/api/get-portfolios");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          activePortfolios = mapPortfolioItems(data);
        }
      }
    } catch (err) {
      console.warn("Using default portfolios data list:", err);
    }
    populateDropdown();
  }

  // Populate the dropdown list with portfolio values (preserving selection)
  function populateDropdown() {
    if (!dynamicPortfolio) return;
    const prevValue = dynamicPortfolio.value;
    dynamicPortfolio.dataset.reviewBound = "true";
    dynamicPortfolio.innerHTML =
      `<option value="" disabled ${prevValue ? "" : "selected"}>Select a portfolio...</option>`;
    activePortfolios.forEach((portfolio) => {
      const option = document.createElement("option");
      option.value = portfolio.id;
      option.textContent = portfolio.pTitle || portfolio.title;
      dynamicPortfolio.appendChild(option);
    });
    if (prevValue && activePortfolios.some((p) => String(p.id) === String(prevValue))) {
      dynamicPortfolio.value = prevValue;
    }
  }

  // Render selected portfolio preview card in the left sidebar
  function renderSelectedPortfolioPreview(selectedItem) {
    const displayContainer = document.getElementById("portfolio-display");
    if (!displayContainer) return;

    if (!selectedItem) {
      return;
    }

    const title = selectedItem.pTitle || selectedItem.title || "Portfolio Project";
    const category = selectedItem.category || "PROJECT";
    const desc =
      selectedItem.description ||
      "Explore this modern web project showcase and review its design and usability.";
    const imgUrl = optimizePreviewImage(
      selectedItem.sourceImg ||
        selectedItem.image_url ||
        "/images/project-images/portfolio-1.webp"
    );
    const link =
      selectedItem.imageURL || selectedItem.project_link || "#";

    displayContainer.style.display = "block";
    displayContainer.innerHTML = `
      <div class="review-preview-card">
        <div class="review-preview-media">
          <img src="${imgUrl}" alt="${title}" loading="eager" decoding="async" onerror="this.style.display='none'" />
        </div>
        <div class="review-preview-meta">
          <span class="category-tag">${category}</span>
        </div>
        <h4>${title}</h4>
        <p>${desc}</p>
        ${
          link && link !== "#"
            ? `<a href="${link}" target="_blank" rel="noopener noreferrer" class="review-preview-link">Live Preview ↗</a>`
            : ""
        }
      </div>
    `;
  }

  // Initialize localStorage for submission count
  function lsSubmitCount() {
    let numSubmit = Number(window.localStorage.getItem("submit-ls")) || 0;
    if (submitDisplay) {
      submitDisplay.textContent = numSubmit || "0";
    }
    localStorage.setItem("submit-ls", numSubmit);
  }

  function checkFormValidity(showAll = false) {
    const portfolioSelected = dynamicPortfolio && dynamicPortfolio.value !== "";
    const selectedStar =
      document.querySelector('input[name="rating"]:checked') ||
      document.querySelector('input[name="stars"]:checked');
    const starsSelected = selectedStar !== null && selectedStar.value !== "";
    const dateSelected = dateInput && dateInput.value !== "";

    if (showAll || hasSubmitted || touchedFields.has("select")) {
      checkFormEntry("select", portfolioSelected ? "present" : "missing");
    }
    if (showAll || hasSubmitted || touchedFields.has("radio")) {
      checkFormEntry("radio", starsSelected ? "present" : "missing");
    }
    if (showAll || hasSubmitted || touchedFields.has("date")) {
      checkFormEntry("date", dateSelected ? "present" : "missing");
    }

    return Boolean(portfolioSelected && starsSelected && dateSelected);
  }

  function checkFormEntry(field, status) {
    const errorContainer = document.querySelector(`#${field}-error-message`);
    if (!errorContainer) return;
    errorContainer.innerHTML = ""; // Clear previous error messages

    const errorMessage = document.createElement("p");
    errorMessage.className = "errMsg";

    switch (`${field}_${status}`) {
      case "select_missing":
        errorMessage.textContent = "Please select a portfolio.";
        break;
      case "radio_missing":
        errorMessage.textContent = "Please select a star rating.";
        break;
      case "date_missing":
        errorMessage.textContent = "Please enter the date.";
        break;
    }

    if (errorMessage.textContent) {
      errorContainer.appendChild(errorMessage);
    }
  }

  function updateRatingLabel(value, isPreview = false) {
    if (!ratingLabelEl) return;
    const text = RATING_LABELS[Number(value)];
    if (text) {
      ratingLabelEl.textContent = `${value}/5 · ${text}`;
      ratingLabelEl.classList.add("has-rating");
    } else if (!isPreview) {
      ratingLabelEl.textContent = "Select a rating";
      ratingLabelEl.classList.remove("has-rating");
    }
  }

  // Explicit star rating synchronizer
  function syncStarRating(value) {
    if (!value) return;
    touchedFields.add("radio");

    // 1. Sync radio button checked state
    const radio =
      document.querySelector(`input[name="rating"][value="${value}"]`) ||
      document.querySelector(`input[name="stars"][value="${value}"]`);
    if (radio && !radio.checked) {
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
    }

    // 2. Sync hidden input if present
    const hiddenInput =
      document.querySelector('input[name="rating_value"]') ||
      document.querySelector('input[name="rating"][type="hidden"]');
    if (hiddenInput) {
      hiddenInput.value = value;
    }

    // 3. Update dynamic rating label
    updateRatingLabel(value);

    // 4. Clear the red star rating error message dynamically
    const radioError = document.querySelector("#radio-error-message");
    if (radioError) {
      radioError.innerHTML = "";
    }

    // 5. Update form validity
    checkFormValidity();
  }

  // Attach change listener to dropdown to load preview
  if (dynamicPortfolio) {
    dynamicPortfolio.addEventListener("change", () => {
      touchedFields.add("select");
      const selectedId = dynamicPortfolio.value;
      const found = activePortfolios.find(
        (p) =>
          String(p.id) === selectedId ||
          p.pTitle === selectedId ||
          p.title === selectedId
      );
      renderSelectedPortfolioPreview(found);
      checkFormValidity();
    });
    dynamicPortfolio.addEventListener("blur", () => {
      touchedFields.add("select");
      checkFormValidity();
    });
  }

  // Attach click and hover listeners to star rating labels
  document.querySelectorAll(".stars-rating label").forEach((label) => {
    const forId = label.getAttribute("for");
    const targetRadio = forId ? document.getElementById(forId) : null;

    label.addEventListener("mouseenter", () => {
      if (targetRadio) updateRatingLabel(targetRadio.value, true);
    });
    label.addEventListener("mouseleave", () => {
      const checked = document.querySelector('input[name="rating"]:checked');
      updateRatingLabel(checked ? checked.value : null);
    });
    label.addEventListener("click", () => {
      if (targetRadio) {
        syncStarRating(targetRadio.value);
      }
    });
  });

  // Attach change and click listeners to radio inputs
  document
    .querySelectorAll('input[name="rating"], input[name="stars"]')
    .forEach((star) => {
      star.addEventListener("change", () => syncStarRating(star.value));
      star.addEventListener("click", () => syncStarRating(star.value));
    });

  // Sync pill toggle checked state
  document.querySelectorAll('.feature-pill input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener("change", () => {
      cb.closest(".feature-pill")?.classList.toggle("is-checked", cb.checked);
    });
  });

  if (dateInput) {
    dateInput.addEventListener("input", () => {
      touchedFields.add("date");
      checkFormValidity();
    });
    dateInput.addEventListener("change", () => {
      touchedFields.add("date");
      checkFormValidity();
    });
  }

  if (reviewForm) {
    reviewForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      hasSubmitted = true;

      const isValid = checkFormValidity(true);
      if (!isValid) {
        return;
      }

      const selectedStar =
        document.querySelector('input[name="rating"]:checked') ||
        document.querySelector('input[name="stars"]:checked');

      const nameInput = document.querySelector("#name") || document.querySelector("#fname");
      const commentsInput = document.querySelector("#comments") || document.querySelector("#written-review");
      const featureCheckboxes = document.querySelectorAll('input[name="features"]:checked');
      const features = Array.from(featureCheckboxes).map((cb) => cb.value);

      const portfolioTitle =
        dynamicPortfolio && dynamicPortfolio.selectedIndex >= 0
          ? dynamicPortfolio.options[dynamicPortfolio.selectedIndex]?.text
          : "";
      const authorName = nameInput ? nameInput.value.trim() : "";
      const feedbackText = commentsInput ? commentsInput.value.trim() : "";
      const parsedRating = selectedStar ? parseInt(selectedStar.value, 10) : 5;

      const payload = {
        portfolio_name: portfolioTitle,
        rating: parsedRating,
        feedback: feedbackText,
        author_name: authorName,
        // Auxiliary fields for backwards compatibility
        name: authorName,
        portfolioId: dynamicPortfolio ? dynamicPortfolio.value : "",
        portfolioName: portfolioTitle,
        date: dateInput ? dateInput.value : getTodayLocalISO(),
        features,
        comments: feedbackText,
      };

      const errorContainer = document.getElementById("review-error-message");
      if (errorContainer) {
        errorContainer.textContent = "";
        errorContainer.style.display = "none";
      }

      setSubmitButtonState(true, "Submitting Review...");

      try {
        const res = await fetch("/api/reviews", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          let numSubmit = Number(window.localStorage.getItem("submit-ls")) || 0;
          numSubmit++;
          localStorage.setItem("submit-ls", numSubmit);

          window.location.href = "/pages/thanks.html";
        } else {
          const errData = await res.json().catch(() => ({}));
          const errMsg = errData.error || "Failed to submit review. Please try again.";
          if (errorContainer) {
            errorContainer.textContent = errMsg;
            errorContainer.style.display = "block";
          }
          setSubmitButtonState(false, "Post a Review");
        }
      } catch (err) {
        console.error("Error submitting review:", err);
        const errMsg = "Network error submitting review. Please check your connection and try again.";
        if (errorContainer) {
          errorContainer.textContent = errMsg;
          errorContainer.style.display = "block";
        }
        setSubmitButtonState(false, "Post a Review");
      }
    });
  }

  const signupBtn = document.querySelector(".signup-btn");
  if (signupBtn) {
    signupBtn.addEventListener("click", () => {
      window.location.href = "signup.html";
    });
  }

  if (dynamicPortfolio) {
    loadPortfolioData();
  }
  if (submitDisplay) {
    lsSubmitCount();
  }
});
