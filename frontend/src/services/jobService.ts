// Job service to handle API calls for job listings

export interface LocalJob {
  id: string
  title: string | null
  description: string | null
  company: string | null
  location: string | null
  postedBy: string | null
  createdAt: string | null
  active: boolean
}

export interface RapidAPIJob {
  job_id: string
  job_title: string
  employer_name: string
  job_description: string
  job_location: string
  job_posted_at_datetime_utc: string | null
  job_employment_type: string
  job_apply_link: string
  job_salary_period?: string | null
  job_min_salary?: number | null
  job_max_salary?: number | null
  job_is_remote?: boolean | null
}

export interface RapidAPIResponse {
  status: string
  data: RapidAPIJob[]
}

export interface RapidAPIJobDetails {
  job_id: string
  job_title: string
  employer_name: string
  employer_website?: string | null
  job_description: string
  job_location: string
  job_posted_at_datetime_utc: string | null
  job_employment_type?: string | null
  job_apply_link?: string | null
  job_benefits?: string[] | null
  job_highlights?: {
    Qualifications?: string[]
    Responsibilities?: string[]
    Benefits?: string[]
  }
  job_salary?: string | null
  job_min_salary?: number | null
  job_max_salary?: number | null
  job_salary_period?: string | null
}

export interface RapidAPIDetailsResponse {
  status: string
  data: RapidAPIJobDetails[]
}

export interface NormalizedJob {
  id: string
  title: string
  description: string
  company: string
  location: string
  createdAt: string | null
  source: 'local' | 'rapidapi'
  applyLink?: string
  employmentType?: string
  salary?: string
  salaryMin?: number | null
  salaryMax?: number | null
  salaryPeriod?: string | null
  isRemote?: boolean | null
}

// Fetch jobs from local backend
export async function fetchLocalJobs(): Promise<LocalJob[]> {
  try {
    const response = await fetch("http://localhost:8080/api/jobs", {
      credentials: "include",
    })
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const result: LocalJob[] = await response.json()
    return result
  } catch (error) {
    console.error("Error fetching local jobs:", error)
    throw error
  }
}

// Fetch RapidAPI job details for a given job_id
export async function fetchRapidJobDetails(jobId: string): Promise<RapidAPIJobDetails | null> {
  try {
    const params = new URLSearchParams({
      job_id: jobId,
      country: 'us'
    })

    const response = await fetch(
      `https://jsearch.p.rapidapi.com/job-details?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-key': 'efa1b0fc04mshe3bf27ddf6d5c80p1cac9bjsn574050d4c9d0',
          'x-rapidapi-host': 'jsearch.p.rapidapi.com'
        }
      }
    )

    if (!response.ok) {
      throw new Error(`RapidAPI details error! status: ${response.status}`)
    }

    const result: RapidAPIDetailsResponse = await response.json()
    if (result.status === 'OK' && result.data && result.data.length > 0) {
      return result.data[0]
    }
    return null
  } catch (error) {
    console.error('Error fetching RapidAPI job details:', error)
    return null
  }
}

// Fetch jobs from RapidAPI
export async function fetchRapidAPIJobs(
  query: string = "developer jobs in chicago",
  page: number = 1,
  numPages: number = 1
): Promise<RapidAPIJob[]> {
  try {
    const params = new URLSearchParams({
      query,
      page: page.toString(),
      num_pages: numPages.toString(),
      country: 'us',
      date_posted: 'all'
    })

    const response = await fetch(
      `https://jsearch.p.rapidapi.com/search?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-key': 'efa1b0fc04mshe3bf27ddf6d5c80p1cac9bjsn574050d4c9d0',
          'x-rapidapi-host': 'jsearch.p.rapidapi.com'
        }
      }
    )

    if (!response.ok) {
      throw new Error(`RapidAPI error! status: ${response.status}`)
    }

    const result: RapidAPIResponse = await response.json()
    
    if (result.status === "OK" && result.data) {
      return result.data
    }
    
    return []
  } catch (error) {
    console.error("Error fetching RapidAPI jobs:", error)
    // Don't throw - return empty array to allow local jobs to still display
    return []
  }
}

// Transform local job to normalized format
function normalizeLocalJob(job: LocalJob): NormalizedJob | null {
  if (!job.title || !job.description || !job.company || !job.location) {
    return null
  }

  return {
    id: `local-${job.id}`,
    title: job.title,
    description: job.description,
    company: job.company,
    location: job.location,
    createdAt: job.createdAt,
    source: 'local'
  }
}

// Transform RapidAPI job to normalized format
function normalizeRapidAPIJob(job: RapidAPIJob): NormalizedJob {
  // Truncate long descriptions to first 300 characters
  const description = job.job_description?.length > 300
    ? job.job_description.substring(0, 300) + "..."
    : job.job_description

  // Format salary if available
  let salary: string | undefined
  if (job.job_min_salary && job.job_max_salary) {
    const period = job.job_salary_period?.toLowerCase() || 'year'
    salary = `$${job.job_min_salary.toLocaleString()} - $${job.job_max_salary.toLocaleString()} per ${period}`
  }

  return {
    id: `rapid-${job.job_id}`,
    title: job.job_title,
    description: description,
    company: job.employer_name,
    location: job.job_location,
    createdAt: job.job_posted_at_datetime_utc,
    source: 'rapidapi',
    applyLink: job.job_apply_link,
    employmentType: job.job_employment_type,
    salary,
    salaryMin: job.job_min_salary ?? null,
    salaryMax: job.job_max_salary ?? null,
    salaryPeriod: job.job_salary_period ?? null,
    isRemote: job.job_is_remote ?? null
  }
}

// Fetch and merge jobs from all sources
export async function fetchAllJobs(
  rapidApiQuery?: string
): Promise<NormalizedJob[]> {
  try {
    // Fetch from both APIs in parallel
    const [localJobs, rapidJobs] = await Promise.allSettled([
      fetchLocalJobs(),
      fetchRapidAPIJobs(rapidApiQuery)
    ])

    const normalizedJobs: NormalizedJob[] = []

    // Process local jobs
    if (localJobs.status === 'fulfilled') {
      const validLocalJobs = localJobs.value
        .map(normalizeLocalJob)
        .filter((job): job is NormalizedJob => job !== null)
      normalizedJobs.push(...validLocalJobs)
    } else {
      console.warn("Failed to fetch local jobs:", localJobs.reason)
    }

    // Process RapidAPI jobs
    if (rapidJobs.status === 'fulfilled') {
      const validRapidJobs = rapidJobs.value.map(normalizeRapidAPIJob)
      normalizedJobs.push(...validRapidJobs)
    } else {
      console.warn("Failed to fetch RapidAPI jobs:", rapidJobs.reason)
    }

    // Sort by date (newest first, nulls last)
    normalizedJobs.sort((a, b) => {
      if (!a.createdAt && !b.createdAt) return 0
      if (!a.createdAt) return 1
      if (!b.createdAt) return -1
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

    return normalizedJobs
  } catch (error) {
    console.error("Error fetching all jobs:", error)
    throw error
  }
}

