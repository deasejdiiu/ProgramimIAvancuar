"""Ndërfaqe web për demonstrimin e NEXUS pa varësi shtesë."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from urllib.parse import urlparse

from src.job_scheduler import JobScheduler


scheduler = JobScheduler()


def job_to_dict(job):
    return {
        "id": job.job_id,
        "name": job.name,
        "priority": job.priority,
        "description": job.description,
    }


class NexusHandler(BaseHTTPRequestHandler):
    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/":
            return self.send_json({"message": "NEXUS API është aktive. Hape frontend-in Angular në http://localhost:4200."})
        if path == "/api/state":
            return self.send_json({
                "pending": [job_to_dict(j) for j in scheduler.pending_jobs_list()],
                "jobs": [
                    {**job_to_dict(job), "status": status}
                    for job, status in scheduler.jobs_snapshot()
                ],
                "history": [job_to_dict(j) for j in scheduler.execution_history()],
                "pending_count": scheduler.pending_jobs(),
                "completed_count": len(scheduler.execution_history()),
                "is_empty": scheduler.is_empty(),
            })

        self.send_json({"error": "Rruga nuk u gjet."}, 404)

    def do_POST(self):
        path = urlparse(self.path).path
        length = int(self.headers.get("Content-Length", "0"))
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
            if path == "/api/jobs":
                job = scheduler.add_job(
                    data.get("name", ""),
                    int(data.get("priority", 3)),
                    data.get("description", ""),
                )
                return self.send_json({"job": job_to_dict(job)}, 201)
            if path == "/api/process":
                job = scheduler.process_next()
                return self.send_json({"job": job_to_dict(job) if job else None})
            if path == "/api/cancel":
                ok = scheduler.cancel_job(int(data.get("id", 0)))
                return self.send_json({"ok": ok}, 200 if ok else 404)
            return self.send_json({"error": "Rruga nuk u gjet."}, 404)
        except (ValueError, TypeError, json.JSONDecodeError) as error:
            return self.send_json({"error": str(error)}, 400)

    def log_message(self, *_args):
        pass


def main():
    address = ("127.0.0.1", 8000)
    print("NEXUS është gati: http://127.0.0.1:8000")
    print("Për ta ndalur, shtyp Ctrl+C në terminal.")
    ThreadingHTTPServer(address, NexusHandler).serve_forever()


if __name__ == "__main__":
    main()
