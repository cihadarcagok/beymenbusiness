document.addEventListener("DOMContentLoaded", () => {
  const currentYear = document.getElementById("currentYear");
  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // Mobile navigation toggle
  const mainNav = document.getElementById("mainNav");
  const navToggle = document.getElementById("navToggle");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  // Services dropdown toggle for click/touch
  const dropdowns = document.querySelectorAll(".nav-dropdown");
  dropdowns.forEach((dd) => {
    const toggle = dd.querySelector(".nav-dropdown-toggle");
    if (toggle) {
      toggle.addEventListener("click", (e) => {
        e.preventDefault();
        const isOpen = dd.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(isOpen));
      });
    }
  });
  document.addEventListener("click", (e) => {
    dropdowns.forEach((dd) => {
      if (!dd.contains(e.target)) {
        dd.classList.remove("open");
        const toggle = dd.querySelector(".nav-dropdown-toggle");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      }
    });
  });

  // Jobs Board logic
  const jobsTpl = document.getElementById("jobsBoardTemplate");
  const jobsMount = document.getElementById("jobs-mount");
  if (jobsTpl && jobsMount) {
    jobsMount.appendChild(jobsTpl.content.cloneNode(true));
  }

  const grids = Array.from(document.querySelectorAll(".jobs-grid"));
  if (grids.length > 0) {
    let allJobs = [];
    const boards = grids.map((grid) => {
      const container = grid.closest(".container");
      return {
        grid,
        countEl: container.querySelector(".jobs-count"),
        searchInput: container.querySelector(".searchInput"),
        cityFilter: container.querySelector(".cityFilter"),
        categoryFilter: container.querySelector(".categoryFilter"),
      };
    });

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function renderBoard(board, jobs) {
      board.grid.innerHTML = "";
      board.countEl.textContent = `Showing ${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}`;

      if (jobs.length === 0) {
        board.grid.innerHTML = `<p style="grid-column: 1 / -1; text-align: center; color: #475569; padding: 2rem;">No matching jobs found. Try clearing your filters.</p>`;
        return;
      }

      jobs.forEach((job) => {
        const card = document.createElement("article");
        card.className = "job-card";
        card.innerHTML = `
          <div>
            <div class="job-top">
              <h3 class="job-title">${escapeHtml(job.title)}</h3>
              <span class="job-cat">${escapeHtml(job.category)}</span>
            </div>
            <p class="job-company">${escapeHtml(job.company)}</p>
            <div class="job-meta">
              <span>📍 ${escapeHtml(job.city)}, NL</span>
              <span>💼 ${escapeHtml(job.type)}</span>
              <span>💰 ${escapeHtml(job.pay)}</span>
            </div>
            <p class="job-desc">${escapeHtml(job.summary)}</p>
          </div>
          <div class="job-footer">
            <span class="job-posted">Posted: ${escapeHtml(job.posted)}</span>
            <a href="${escapeHtml(job.applyUrl)}" class="btn btn-sm btn-primary" target="_blank" rel="noopener noreferrer">Apply Now</a>
          </div>
        `;
        board.grid.appendChild(card);
      });
    }

    function filterBoard(board) {
      const query = board.searchInput.value.trim().toLowerCase();
      const city = board.cityFilter.value;
      const category = board.categoryFilter.value;

      const filtered = allJobs.filter((job) => {
        const matchesCity = city === "ALL" || job.city === city;
        const matchesCategory = category === "ALL" || job.category === category;
        const matchesQuery =
          !query ||
          job.title.toLowerCase().includes(query) ||
          job.company.toLowerCase().includes(query) ||
          job.summary.toLowerCase().includes(query) ||
          job.city.toLowerCase().includes(query);
        return matchesCity && matchesCategory && matchesQuery;
      });

      renderBoard(board, filtered);
    }

    boards.forEach((board) => {
      board.searchInput.addEventListener("input", () => filterBoard(board));
      board.cityFilter.addEventListener("change", () => filterBoard(board));
      board.categoryFilter.addEventListener("change", () => filterBoard(board));
    });

    const SHEETS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSVQS-IJX41z-4sFARhTkQX0y-BI6JpTvgVzKPabK0pfZuXxBsRShPJtr5r5BEXouO1k64fi5_0eCsH/pub?gid=0&single=true&output=csv";

    function parseCsvLine(line) {
      const cells = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === "," && !inQuotes) {
          cells.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    }

    function csvToJobs(csvText) {
      const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return [];
      const headers = parseCsvLine(lines[0]).map((h) => h.trim());
      return lines.slice(1).map((line) => {
        const vals = parseCsvLine(line);
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h] = vals[idx] || "";
        });
        return obj;
      });
    }

    async function loadJobs() {
      let baseJobs = [];
      try {
        const res = await fetch(SHEETS_CSV_URL, { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          baseJobs = csvToJobs(text).filter((j) => j.title && j.company);
        }
      } catch (err) {
        console.error("Sheets CSV fetch failed, falling back to jobs.json:", err);
      }

      if (baseJobs.length === 0) {
        try {
          const fallback = await fetch("jobs.json", { cache: "no-store" });
          if (fallback.ok) {
            baseJobs = await fallback.json();
          }
        } catch (err) {
          console.error(err);
        }
      }

      allJobs = baseJobs;
      if (allJobs.length === 0) {
        boards.forEach((board) => {
          board.countEl.textContent = "No jobs listed yet.";
        });
        return;
      }
      boards.forEach((board) => filterBoard(board));
    }

    loadJobs();
  }

  // Inline Employer Job Posting Form (employers.html) — Formspree integration preserved
  const openBtn = document.getElementById("openJobFormBtn");
  const closeBtn = document.getElementById("closeJobFormBtn");
  const panel = document.getElementById("employerJobFormPanel");
  const form = document.getElementById("employerJobForm");
  const statusEl = document.getElementById("jobFormStatus");

  if (openBtn && panel) {
    openBtn.addEventListener("click", () => {
      const isHidden = panel.hasAttribute("hidden");
      if (isHidden) {
        panel.removeAttribute("hidden");
        openBtn.setAttribute("aria-expanded", "true");
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else {
        panel.setAttribute("hidden", "");
        openBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  if (closeBtn && panel && openBtn) {
    closeBtn.addEventListener("click", () => {
      panel.setAttribute("hidden", "");
      openBtn.setAttribute("aria-expanded", "false");
    });
  }

  function buildJobObjectFromForm() {
    const contact = document.getElementById("jobApplyEmail").value.trim();
    const title = document.getElementById("jobTitle").value.trim();
    const city = document.getElementById("jobCity").value;
    const applyUrl = /^https?:\/\//i.test(contact)
      ? contact
      : `mailto:${contact}?subject=${encodeURIComponent(`Application: ${title} - ${city}`)}`;

    return {
      title,
      company: document.getElementById("jobCompany").value.trim(),
      city,
      category: document.getElementById("jobCategory").value,
      type: document.getElementById("jobType").value.trim(),
      pay: document.getElementById("jobPay").value.trim(),
      posted: new Date().toLocaleDateString("en-CA", { month: "short", year: "numeric" }),
      summary: document.getElementById("jobSummary").value.trim(),
      applyUrl,
    };
  }

  const FORMSPREE_ENDPOINT = "https://formspree.io/f/xnpvwrrq";

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const newJob = buildJobObjectFromForm();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }

      try {
        const response = await fetch(FORMSPREE_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            _subject: `Pending Job Approval: ${newJob.title} (${newJob.city})`,
            recipient_email: "cihadarcagok@gmail.com",
            ...newJob,
          }),
        });

        if (!response.ok) {
          throw new Error("Formspree submission failed");
        }

        statusEl.textContent =
          `Your job listing "${newJob.title}" has been sent for approval. Complete the $30 CAD PayPal payment below so we can match your receipt and publish.`;
        const paymentBox = document.getElementById("employerPaymentBox");
        if (paymentBox) {
          paymentBox.hidden = false;
          paymentBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        form.reset();
      } catch (_) {
        statusEl.textContent =
          "Could not send automatically. Please email cihadarcagok@gmail.com with your job details.";
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit for Approval";
        }
      }
    });
  }
});
