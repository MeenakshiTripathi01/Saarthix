import { JobList } from "../components/JobList";
import { Header } from "../components/headers";

export default function JobsPage() {
  return (
    <div className="min-h-screen">
      <Header />
      <JobList />
    </div>
  );
}
