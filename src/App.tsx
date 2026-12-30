
import { useEffect, useMemo, useState } from "react";
import Fuse from "fuse.js";
import Papa from "papaparse";
import "./App.css";

type Company = {
  company_number: string;
  name: string;
  old_name: string;
  state: string;
  incorporated: string;
  status: string;
  paid_up_capital_inr: string;
};

function normalize(value: string | undefined): string {
  return (value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function getMatchLabel(company: Company, search: string): string {
  const query = normalize(search);

  if (!query) return "";

  if (normalize(company.company_number) === query) {
    return "Exact number match";
  }

  if (normalize(company.old_name) === query) {
    return "Previous name match";
  }

  if (normalize(company.name) === query) {
    return "Exact name match";
  }

  return "Similar match";
}

function App() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState("");
  const [selectedState, setSelectedState] = useState("All States");
  const [selectedStatus, setSelectedStatus] = useState("All Statuses");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Load CSV data
  useEffect(() => {
    Papa.parse<Company>("/companies.csv", {
      download: true,
      header: true,
      skipEmptyLines: true,

      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          setError("Unable to read company data. Please check the CSV file.");
          setLoading(false);
          return;
        }

        const cleaned = results.data.filter(
          (company) => company.name && company.company_number
        );

        setCompanies(cleaned);
        setLoading(false);
      },

      error: () => {
        setError("Unable to load company data. Please refresh the page.");
        setLoading(false);
      },
    });
  }, []);

  // State filter options
  const states = useMemo(() => {
    const uniqueStates = [
      ...new Set(companies.map((c) => c.state).filter(Boolean)),
    ];

    return ["All States", ...uniqueStates.sort()];
  }, [companies]);

  // Status filter options
  const statuses = useMemo(() => {
    const uniqueStatuses = [
      ...new Set(companies.map((c) => c.status).filter(Boolean)),
    ];

    return ["All Statuses", ...uniqueStatuses.sort()];
  }, [companies]);

  // Configure fuzzy search
  const fuse = useMemo(
    () =>
      new Fuse(companies, {
        keys: [
          { name: "name", weight: 0.55 },
          { name: "old_name", weight: 0.25 },
          { name: "company_number", weight: 0.2 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
        minMatchCharLength: 2,
        includeScore: true,
      }),
    [companies]
  );

  // Search and filter companies
  const filteredCompanies = useMemo(() => {
    const query = normalize(search);

    let results: Company[];

    if (query) {
      const matches = fuse.search(query);

      const getPriority = (company: Company): number => {
        const name = normalize(company.name);
        const oldName = normalize(company.old_name);
        const number = normalize(company.company_number);

        if (number === query) return 0;
        if (oldName === query) return 1;
        if (name === query) return 2;

        return 3;
      };

      results = matches
        .sort((a, b) => {
          const priorityDifference =
            getPriority(a.item) - getPriority(b.item);

          if (priorityDifference !== 0) {
            return priorityDifference;
          }

          return (a.score ?? 1) - (b.score ?? 1);
        })
        .map((result) => result.item);
    } else {
      results = companies;
    }

    if (selectedState !== "All States") {
      results = results.filter(
        (company) => company.state === selectedState
      );
    }

    if (selectedStatus !== "All Statuses") {
      results = results.filter(
        (company) => company.status === selectedStatus
      );
    }

    return results;
  }, [companies, fuse, search, selectedState, selectedStatus]);

  // Reset pagination when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedState, selectedStatus]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredCompanies.length / pageSize);

  // Keep current page valid if result count changes
  useEffect(() => {
    if (totalPages === 0) {
      setCurrentPage(1);
    } else if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const displayedCompanies = filteredCompanies.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Compact pagination numbers
  const paginationItems: (number | "...")[] = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) {
      paginationItems.push(i);
    }
  } else {
    paginationItems.push(1);

    if (currentPage > 3) {
      paginationItems.push("...");
    }

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    for (let i = start; i <= end; i++) {
      paginationItems.push(i);
    }

    if (currentPage < totalPages - 2) {
      paginationItems.push("...");
    }

    paginationItems.push(totalPages);
  }

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  // Reset search and filters
  const clearFilters = () => {
    setSearch("");
    setSelectedState("All States");
    setSelectedStatus("All Statuses");
    setCurrentPage(1);
  };

  return (
    <div className="app">

      {/* Navigation */}
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-icon">F</span>
          <span>FileSure</span>
        </a>

        <span className="topbar-label">
          Company Registry Search
        </span>
      </header>

      <main className="main-content">

        {/* Hero */}
        <section className="hero">
          <div className="eyebrow">
            COMPANY INFORMATION, SIMPLIFIED
          </div>

          <h1>
            Find the right company.
            <br />
            <span>With confidence.</span>
          </h1>

          <p>
            Search registered companies by name, previous name or
            company number. Even a small spelling mistake won't stop you.
          </p>
        </section>

        {/* Search and filters */}
        <section className="search-panel">

          <label htmlFor="company-search">
            Search company information
          </label>

          <div className="search-box">
            <span className="search-icon">⌕</span>

            <input
              id="company-search"
              type="text"
              value={search}
              maxLength={200}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Enter company name, old name or company number..."
            />

            {search && (
              <button
                className="clear-search"
                type="button"
                onClick={() => setSearch("")}
              >
                Clear
              </button>
            )}
          </div>

          <div className="search-hint">
            Try a company name, a previous name, or its registration number.
          </div>

          <div className="filters">

            <div className="filter-field">
              <label htmlFor="state-filter">State</label>

              <select
                id="state-filter"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
              >
                {states.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field">
              <label htmlFor="status-filter">Company status</label>

              <select
                id="status-filter"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="reset-button"
              type="button"
              onClick={clearFilters}
            >
              Reset filters
            </button>

          </div>
        </section>

        {/* Results */}
        <section className="results-section">

          <div className="results-heading">
            <div>
              <h2>Company results</h2>

              <p>
                {loading
                  ? "Loading company records..."
                  : `${filteredCompanies.length} matching record${
                      filteredCompanies.length === 1 ? "" : "s"
                    }`}
              </p>
            </div>

            <span className="dataset-label">
              {companies.length} records in dataset
            </span>
          </div>

          {/* Loading */}
          {loading && (
            <div className="message">
              Loading company information...
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="message error-message">
              {error}
            </div>
          )}

          {/* No results */}
          {!loading && !error && filteredCompanies.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">⌕</div>

              <h3>No matching companies found</h3>

              <p>
                Try checking the spelling or using a shorter search term.
              </p>

              <p>
                You can also search by a previous company name
                or registration number.
              </p>

              <button
                className="primary-button"
                type="button"
                onClick={clearFilters}
              >
                Clear search and filters
              </button>
            </div>
          )}

          {/* Company cards */}
          {!loading && !error && displayedCompanies.length > 0 && (
            <div className="company-list">

              {displayedCompanies.map((company, index) => (
                <article
                  className="company-card"
                  key={`${company.company_number}-${index}`}
                >

                  <div className="company-main">

                    <div className="company-initial">
                      {company.name?.charAt(0)?.toUpperCase() || "C"}
                    </div>

                    <div className="company-name-block">
                      <h3>{company.name}</h3>

                      <p>
                        Registration No: {company.company_number}
                      </p>

                      {search.trim() && (
                        <span className="match-label">
                          {getMatchLabel(company, search)}
                        </span>
                      )}
                    </div>

                    <span
                      className={`status ${
                        normalize(company.status).replace(/\s+/g, "-")
                      }`}
                    >
                      {company.status || "Status unavailable"}
                    </span>

                  </div>

                  {/* Previous name */}
                  {company.old_name && (
                    <div className="old-name">
                      <span>Previous name</span>
                      <strong>{company.old_name}</strong>
                    </div>
                  )}

                  {/* Company details */}
                  <div className="company-details">

                    <div>
                      <span>State</span>
                      <strong>
                        {company.state || "Not available"}
                      </strong>
                    </div>

                    <div>
                      <span>Incorporated</span>
                      <strong>
                        {company.incorporated || "Not available"}
                      </strong>
                    </div>

                    <div>
                      <span>Paid-up capital</span>
                      <strong>
                        {company.paid_up_capital_inr
                          ? `₹${Number(
                              company.paid_up_capital_inr
                            ).toLocaleString("en-IN")}`
                          : "Not available"}
                      </strong>
                    </div>

                  </div>
                </article>
              ))}

            </div>
          )}

          {/* Compact pagination */}
          {!loading && !error && totalPages > 1 && (
            <div className="pagination">

              <button
                type="button"
                className="page-button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                ← Previous
              </button>

              <div className="page-numbers">
                {paginationItems.map((page, index) =>
                  page === "..." ? (
                    <span
                      key={`dots-${index}`}
                      className="page-dots"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      type="button"
                      onClick={() => goToPage(page)}
                      className={`page-number ${
                        currentPage === page ? "active" : ""
                      }`}
                      aria-current={
                        currentPage === page ? "page" : undefined
                      }
                    >
                      {page}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                className="page-button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                Next →
              </button>

            </div>
          )}

          {/* Pagination information */}
          {!loading && !error && filteredCompanies.length > 0 && (
            <p className="pagination-info">
              Showing {(currentPage - 1) * pageSize + 1}–
              {Math.min(
                currentPage * pageSize,
                filteredCompanies.length
              )}{" "}
              of {filteredCompanies.length} companies
            </p>
          )}

        </section>
      </main>

      <footer>
        FileSure · Smart Company Search
      </footer>

    </div>
  );
}

export default App;
