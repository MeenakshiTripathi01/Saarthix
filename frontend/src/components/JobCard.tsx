import { MapPin, Building2, Clock, ExternalLink, Briefcase, DollarSign } from "lucide-react"
import { isAuthenticated, redirectToGoogleLogin } from "../services/auth"

interface JobCardProps {
  job: {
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
  }
  onViewDetails?: (jobId: string) => void
}

export function JobCard({ job, onViewDetails }: JobCardProps) {
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Recently posted"
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  const handleApply = () => {
    if (!isAuthenticated()) {
      redirectToGoogleLogin()
      return
    }
    if (job.applyLink) {
      window.open(job.applyLink, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="group flex flex-col rounded-lg border border-gray-200 bg-white p-6 transition-all hover:shadow-lg hover:border-blue-400 hover:-translate-y-0.5 shadow-sm">
      <div className="mb-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-semibold text-gray-900 flex-1">{job.title}</h2>
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            job.source === 'rapidapi'
              ? "bg-green-100 text-green-800"
              : "bg-blue-100 text-blue-800"
          }`}>
            {job.source === 'rapidapi' ? "External" : "Local"}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-600">{job.company}</span>
        </div>
      </div>

      {/* Description */}
      <p className="mb-4 line-clamp-3 text-sm text-gray-700">{job.description}</p>

      {/* Additional info for external jobs */}
      {job.employmentType && (
        <div className="mb-3 flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-gray-500" />
          <span className="text-xs text-gray-600">{job.employmentType}</span>
        </div>
      )}

      {job.salary && (
        <div className="mb-3 flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-gray-500" />
          <span className="text-xs font-medium text-green-700">{job.salary}</span>
        </div>
      )}

      {/* Footer with location and date */}
      <div className="mt-auto flex items-center justify-between border-t border-gray-200 pt-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-gray-500" />
          <span className="text-xs text-gray-600">{job.location}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-gray-500" />
          <span className="text-xs text-gray-600">{formatDate(job.createdAt)}</span>
        </div>
      </div>

      {/* Call to action */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          onClick={() => onViewDetails?.(job.id)}
          className="w-full rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          View Details
        </button>
        {job.applyLink ? (
          <button 
            onClick={handleApply}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            Apply Now
            <ExternalLink className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
