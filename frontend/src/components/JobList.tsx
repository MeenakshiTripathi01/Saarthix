import { useEffect, useMemo, useRef, useState } from "react"
import { JobCard } from "./JobCard"
import { fetchAllJobs, fetchRapidJobDetails } from "../services/jobService"
import type { NormalizedJob } from "../services/jobService"
import { Search, X, ExternalLink, MapPin, Building2, Clock } from "lucide-react"
import { isAuthenticated, redirectToGoogleLogin } from "../services/auth"

export function JobList() {
  const [jobs, setJobs] = useState<NormalizedJob[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState<string>("developer jobs in chicago")
  const debouncedQuery = useDebouncedValue(query, 500)
  const [sourceFilter, setSourceFilter] = useState<"all" | "local" | "rapidapi">("all")
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest")
  const requestIdRef = useRef(0)
  const [companyFilter, setCompanyFilter] = useState<string>("")
  const [locationFilter, setLocationFilter] = useState<string>("")
  const [employmentFilter, setEmploymentFilter] = useState<{ fulltime: boolean; parttime: boolean }>({ fulltime: false, parttime: false })
  const [remoteFilter, setRemoteFilter] = useState<"any" | "remote" | "onsite">("any")
  const [postedWithin, setPostedWithin] = useState<"any" | "1d" | "7d" | "30d">("any")
  const [minSalary, setMinSalary] = useState<string>("")

  useEffect(() => {
    const loadJobs = async () => {
      try {
        setLoading(true)
        setError(null)
        const currentId = ++requestIdRef.current
        
        // Fetch from both local API and RapidAPI in parallel
        const allJobs = await fetchAllJobs(debouncedQuery || "developer jobs in chicago")
        
        // Ignore out-of-order (stale) responses
        if (currentId === requestIdRef.current) {
          setJobs(allJobs)
        }
      } catch (err) {
        console.error("Error fetching jobs:", err)
        setError("Error fetching jobs. Please try again later.")
      } finally {
        // Only end loading for the latest request
        if (requestIdRef.current === 0 || requestIdRef.current) {
          setLoading(false)
        }
      }
    }

    loadJobs()
  }, [debouncedQuery])

  const filteredJobs = useMemo(() => {
    const q = (debouncedQuery || "").trim().toLowerCase()
    let result = jobs
    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean)
      result = result.filter((job) => {
        const haystack = `${job.title} ${job.company} ${job.location} ${job.description}`.toLowerCase()
        // All tokens must be present for a stricter, more exact match
        return tokens.every((t) => haystack.includes(t))
      })
    }
    // Company filter
    const companyQ = companyFilter.trim().toLowerCase()
    if (companyQ) {
      result = result.filter((job) => job.company.toLowerCase().includes(companyQ))
    }
    // Location filter
    const locationQ = locationFilter.trim().toLowerCase()
    if (locationQ) {
      result = result.filter((job) => job.location.toLowerCase().includes(locationQ))
    }
    // Employment type filter
    if (employmentFilter.fulltime || employmentFilter.parttime) {
      result = result.filter((job) => {
        const type = (job.employmentType || "").toLowerCase()
        const matchesFull = employmentFilter.fulltime ? type.includes("full") : false
        const matchesPart = employmentFilter.parttime ? type.includes("part") : false
        return (employmentFilter.fulltime && matchesFull) || (employmentFilter.parttime && matchesPart)
      })
    }
    // Remote filter
    if (remoteFilter !== "any") {
      result = result.filter((job) => {
        const flag = job.isRemote
        // Heuristic fallback if flag is missing
        const textRemote = `${job.location} ${job.description}`.toLowerCase().includes("remote")
        const isRemote = flag === true || (flag == null && textRemote)
        return remoteFilter === "remote" ? isRemote : !isRemote
      })
    }
    // Posted within filter
    if (postedWithin !== "any") {
      const days = postedWithin === "1d" ? 1 : postedWithin === "7d" ? 7 : 30
      const now = Date.now()
      result = result.filter((job) => {
        if (!job.createdAt) return false
        const t = new Date(job.createdAt).getTime()
        return now - t <= days * 24 * 60 * 60 * 1000
      })
    }
    // Minimum salary filter
    const minSal = parseInt(minSalary, 10)
    if (!Number.isNaN(minSal) && minSal > 0) {
      result = result.filter((job) => {
        const min = job.salaryMin ?? null
        const max = job.salaryMax ?? null
        if (min == null && max == null) return false
        if (max != null) return max >= minSal
        return (min as number) >= minSal
      })
    }
    if (sourceFilter !== "all") {
      result = result.filter((job) => job.source === sourceFilter)
    }
    const sorted = [...result].sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return sortOrder === "newest" ? bTime - aTime : aTime - bTime
    })
    return sorted
  }, [jobs, debouncedQuery, sourceFilter, sortOrder, companyFilter, locationFilter, employmentFilter, remoteFilter, postedWithin, minSalary])

  const totalCount = filteredJobs.length
  const localCount = filteredJobs.filter((j) => j.source === "local").length
  const externalCount = filteredJobs.filter((j) => j.source === "rapidapi").length
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedJob, setSelectedJob] = useState<NormalizedJob | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [rapidDetails, setRapidDetails] = useState<any | null>(null)

  const handleViewDetails = async (jobId: string) => {
    const job = filteredJobs.find((j) => j.id === jobId) || jobs.find((j) => j.id === jobId) || null
    setSelectedJob(job)
    setDetailsOpen(true)
    setDetailsError(null)
    setRapidDetails(null)

    if (!job) return
    if (job.source === "rapidapi") {
      try {
        setDetailsLoading(true)
        const rapidId = job.id.replace(/^rapid-/, "")
        const details = await fetchRapidJobDetails(rapidId)
        setRapidDetails(details)
      } catch (e) {
        setDetailsError("Failed to load job details.")
      } finally {
        setDetailsLoading(false)
      }
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <HeaderControls
          query={query}
          setQuery={setQuery}
          debouncedQuery={debouncedQuery}
          sourceFilter={sourceFilter}
          setSourceFilter={setSourceFilter}
          sortOrder={sortOrder}
          setSortOrder={setSortOrder}
          totalCount={0}
          localCount={0}
          externalCount={0}
          companyFilter={companyFilter}
          setCompanyFilter={setCompanyFilter}
          locationFilter={locationFilter}
          setLocationFilter={setLocationFilter}
          employmentFilter={employmentFilter}
          setEmploymentFilter={setEmploymentFilter}
          remoteFilter={remoteFilter}
          setRemoteFilter={setRemoteFilter}
          postedWithin={postedWithin}
          setPostedWithin={setPostedWithin}
          minSalary={minSalary}
          setMinSalary={setMinSalary}
        />
        <SkeletonGrid />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-lg border border-red-200 bg-red-50 p-12 text-center shadow-sm">
          <p className="text-lg text-red-600">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <HeaderControls
        query={query}
        setQuery={setQuery}
        debouncedQuery={debouncedQuery}
        sourceFilter={sourceFilter}
        setSourceFilter={setSourceFilter}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        totalCount={totalCount}
        localCount={localCount}
        externalCount={externalCount}
        companyFilter={companyFilter}
        setCompanyFilter={setCompanyFilter}
        locationFilter={locationFilter}
        setLocationFilter={setLocationFilter}
        employmentFilter={employmentFilter}
        setEmploymentFilter={setEmploymentFilter}
        remoteFilter={remoteFilter}
        setRemoteFilter={setRemoteFilter}
        postedWithin={postedWithin}
        setPostedWithin={setPostedWithin}
        minSalary={minSalary}
        setMinSalary={setMinSalary}
      />

      {filteredJobs.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-12 text-center shadow-sm">
          <p className="text-lg text-gray-600">No job listings available at the moment.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
          {filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} onViewDetails={handleViewDetails} />
          ))}
        </div>
      )}
      <JobDetailsModal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        job={selectedJob}
        loading={detailsLoading}
        error={detailsError}
        rapidDetails={rapidDetails}
      />
    </div>
  )
}

// Simple debounce hook
function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

type HeaderControlsProps = {
  query: string
  setQuery: (q: string) => void
  debouncedQuery: string
  sourceFilter: "all" | "local" | "rapidapi"
  setSourceFilter: (s: "all" | "local" | "rapidapi") => void
  sortOrder: "newest" | "oldest"
  setSortOrder: (s: "newest" | "oldest") => void
  totalCount: number
  localCount: number
  externalCount: number
  companyFilter: string
  setCompanyFilter: (v: string) => void
  locationFilter: string
  setLocationFilter: (v: string) => void
  employmentFilter: { fulltime: boolean; parttime: boolean }
  setEmploymentFilter: (v: { fulltime: boolean; parttime: boolean }) => void
  remoteFilter: "any" | "remote" | "onsite"
  setRemoteFilter: (v: "any" | "remote" | "onsite") => void
  postedWithin: "any" | "1d" | "7d" | "30d"
  setPostedWithin: (v: "any" | "1d" | "7d" | "30d") => void
  minSalary: string
  setMinSalary: (v: string) => void
}

function HeaderControls(props: HeaderControlsProps) {
  const {
    query, setQuery, debouncedQuery,
    sourceFilter, setSourceFilter,
    sortOrder, setSortOrder,
    totalCount, localCount, externalCount,
    companyFilter, setCompanyFilter,
    locationFilter, setLocationFilter,
    employmentFilter, setEmploymentFilter,
    remoteFilter, setRemoteFilter,
    postedWithin, setPostedWithin,
    minSalary, setMinSalary
  } = props

  const hasActiveFilters =
    sourceFilter !== "all" ||
    companyFilter.trim().length > 0 ||
    locationFilter.trim().length > 0 ||
    employmentFilter.fulltime ||
    employmentFilter.parttime ||
    remoteFilter !== "any" ||
    postedWithin !== "any" ||
    (minSalary && parseInt(minSalary, 10) > 0)

  const clearAllFilters = () => {
    setSourceFilter("all")
    setCompanyFilter("")
    setLocationFilter("")
    setEmploymentFilter({ fulltime: false, parttime: false })
    setRemoteFilter("any")
    setPostedWithin("any")
    setMinSalary("")
  }

  return (
    <div className="mb-8 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Search */}
        <div className="w-full md:max-w-xl">
          <label className="sr-only" htmlFor="job-search">Search jobs</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                id="job-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search jobs (e.g., backend remote, React Chicago, Java Bangalore)"
                className="w-full rounded-md border border-gray-300 bg-white py-2 pl-3 pr-9 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {query ? (
                <button
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
            <div className="hidden rounded-md border border-gray-300 bg-white p-2 text-gray-500 md:inline-flex">
              <Search className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {debouncedQuery?.trim()
              ? `Showing results for “${debouncedQuery}” (${totalCount})`
              : `Showing all jobs (${totalCount})`}
          </div>
        </div>

        {/* Quick Filters */}
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
            <FilterButton
              active={sourceFilter === "all"}
              label={`All (${totalCount})`}
              onClick={() => setSourceFilter("all")}
            />
            <FilterButton
              active={sourceFilter === "local"}
              label={`Local (${localCount})`}
              onClick={() => setSourceFilter("local")}
            />
            <FilterButton
              active={sourceFilter === "rapidapi"}
              label={`External (${externalCount})`}
              onClick={() => setSourceFilter("rapidapi")}
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-xs text-gray-500">Sort</label>
            <select
              id="sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
              className="rounded-md border border-gray-300 bg-white py-1.5 pl-2 pr-6 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>
      </div>

      {/* Detailed Filters */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-600">Filters</span>
          {hasActiveFilters ? (
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          ) : (
            <span className="text-xs text-gray-400">No filters applied</span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="company" className="mb-1 block text-xs font-medium text-gray-600">Company</label>
          <input
            id="company"
            type="text"
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            placeholder="e.g., Capital One"
            className="w-full rounded-md border border-gray-300 bg-white py-2 px-3 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <label htmlFor="location" className="mb-1 block text-xs font-medium text-gray-600">Location</label>
          <input
            id="location"
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="e.g., Chicago, Remote"
            className="w-full rounded-md border border-gray-300 bg-white py-2 px-3 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Employment Type</label>
          <div className="flex items-center gap-3 rounded-md border border-gray-300 bg-white p-2">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={employmentFilter.fulltime}
                onChange={(e) => setEmploymentFilter({ ...employmentFilter, fulltime: e.target.checked })}
                className="h-4 w-4"
              />
              Full-time
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={employmentFilter.parttime}
                onChange={(e) => setEmploymentFilter({ ...employmentFilter, parttime: e.target.checked })}
                className="h-4 w-4"
              />
              Part-time
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="posted" className="mb-1 block text-xs font-medium text-gray-600">Posted Within</label>
            <select
              id="posted"
              value={postedWithin}
              onChange={(e) => setPostedWithin(e.target.value as "any" | "1d" | "7d" | "30d")}
              className="w-full rounded-md border border-gray-300 bg-white py-2 px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="any">Any time</option>
              <option value="1d">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
          <div>
            <label htmlFor="remote" className="mb-1 block text-xs font-medium text-gray-600">Work Type</label>
            <select
              id="remote"
              value={remoteFilter}
              onChange={(e) => setRemoteFilter(e.target.value as "any" | "remote" | "onsite")}
              className="w-full rounded-md border border-gray-300 bg-white py-2 px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="any">Any</option>
              <option value="remote">Remote</option>
              <option value="onsite">On-site</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="min-salary" className="mb-1 block text-xs font-medium text-gray-600">Minimum Salary (USD)</label>
          <input
            id="min-salary"
            type="number"
            min={0}
            step={1000}
            value={minSalary}
            onChange={(e) => setMinSalary(e.target.value)}
            placeholder="e.g., 120000"
            className="w-full rounded-md border border-gray-300 bg-white py-2 px-3 text-sm placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        </div>
      </div>
    </div>
  )
}

function FilterButton(props: { active: boolean; label: string; onClick: () => void }) {
  const { active, label, onClick } = props
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 text-sm rounded-md transition-colors ${
        active
          ? "bg-blue-600 text-white shadow-sm"
          : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      {label}
    </button>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm animate-pulse">
          <div className="mb-4 h-6 w-2/3 rounded bg-gray-200" />
          <div className="mb-2 h-4 w-1/3 rounded bg-gray-200" />
          <div className="mb-4 h-16 w-full rounded bg-gray-200" />
          <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
            <div className="h-4 w-24 rounded bg-gray-200" />
            <div className="h-4 w-20 rounded bg-gray-200" />
          </div>
          <div className="mt-4 h-9 w-full rounded bg-gray-200" />
        </div>
      ))}
    </div>
  )
}

type JobDetailsModalProps = {
  open: boolean
  onClose: () => void
  job: NormalizedJob | null
  loading: boolean
  error: string | null
  rapidDetails: any | null
}

function JobDetailsModal({ open, onClose, job, loading, error, rapidDetails }: JobDetailsModalProps) {
  if (!open || !job) return null
  const title = rapidDetails?.job_title || job.title
  const company = rapidDetails?.employer_name || job.company
  const location = rapidDetails?.job_location || job.location
  const description = rapidDetails?.job_description || job.description
  const employmentType = rapidDetails?.job_employment_type || job.employmentType
  const applyLink = rapidDetails?.job_apply_link || job.applyLink
  const postedAt = rapidDetails?.job_posted_at_datetime_utc || job.createdAt
  const benefits: string[] | undefined =
    rapidDetails?.job_highlights?.Benefits || rapidDetails?.job_benefits || undefined
  const qualifications: string[] | undefined =
    rapidDetails?.job_highlights?.Qualifications || undefined
  const responsibilities: string[] | undefined =
    rapidDetails?.job_highlights?.Responsibilities || undefined

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 p-0 sm:p-6">
      <div className="w-full sm:max-w-3xl rounded-t-xl sm:rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 sm:px-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span className="inline-flex items-center gap-1"><Building2 className="h-4 w-4 text-gray-400" /> {company}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4 text-gray-400" /> {location}</span>
              {postedAt ? (
                <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4 text-gray-400" /> {new Date(postedAt).toLocaleDateString()}</span>
              ) : null}
              {employmentType ? <span className="inline-flex items-center gap-1">{employmentType}</span> : null}
            </div>
          </div>
          <button onClick={onClose} className="rounded-md border border-gray-200 px-2 py-1 text-sm text-gray-600 hover:bg-gray-50">Close</button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-4 py-4 sm:px-6">
          {loading ? (
            <div className="animate-pulse">
              <div className="mb-3 h-4 w-2/3 rounded bg-gray-200" />
              <div className="mb-3 h-4 w-3/4 rounded bg-gray-200" />
              <div className="mb-3 h-4 w-1/2 rounded bg-gray-200" />
              <div className="mt-6 h-24 w-full rounded bg-gray-200" />
            </div>
          ) : error ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          ) : (
            <>
              <div className="prose prose-sm max-w-none">
                <p className="whitespace-pre-line text-gray-800">{description}</p>
              </div>

              {qualifications && qualifications.length > 0 ? (
                <div className="mt-6">
                  <h4 className="text-sm font-semibold text-gray-900">Qualifications</h4>
                  <ul className="mt-2 list-disc pl-5 text-sm text-gray-700">
                    {qualifications.map((q: string, i: number) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              ) : null}

              {responsibilities && responsibilities.length > 0 ? (
                <div className="mt-6">
                  <h4 className="text-sm font-semibold text-gray-900">Responsibilities</h4>
                  <ul className="mt-2 list-disc pl-5 text-sm text-gray-700">
                    {responsibilities.map((r: string, i: number) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              ) : null}

              {benefits && benefits.length > 0 ? (
                <div className="mt-6">
                  <h4 className="text-sm font-semibold text-gray-900">Benefits</h4>
                  <ul className="mt-2 list-disc pl-5 text-sm text-gray-700">
                    {benefits.map((b: string, i: number) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-3 sm:px-6">
          <div className="text-xs text-gray-500">{job.source === 'rapidapi' ? 'External job' : 'Local job'}</div>
          <div className="flex items-center gap-2">
            {applyLink ? (
              isAuthenticated() ? (
                <a
                  href={applyLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Apply Now <ExternalLink className="h-4 w-4" />
                </a>
              ) : (
                <button
                  onClick={redirectToGoogleLogin}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Login to Apply
                </button>
              )
            ) : null}
            <button onClick={onClose} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Close</button>
          </div>
        </div>
      </div>
    </div>
  )
}
