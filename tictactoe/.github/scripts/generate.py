import os
import json
import subprocess
import anthropic

client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

issue_title = os.environ["ISSUE_TITLE"]
issue_body = os.environ["ISSUE_BODY"]
issue_number = os.environ["ISSUE_NUMBER"]

CONTEXT_PATHS = [
    "src/routes/+page.svelte",
    "src/routes/+layout.svelte",
    "src/app.html",
    "package.json",
    "svelte.config.js",
]

context_parts = []
for path in CONTEXT_PATHS:
    try:
        with open(path) as f:
            content = f.read()
        context_parts.append(f"### {path}\n```\n{content}\n```")
    except FileNotFoundError:
        pass

context = "\n\n".join(context_parts)

prompt = f"""You are a code generator for a SvelteKit TypeScript project (a Tic Tac Toe web game).

Current codebase:
{context}

GitHub Issue #{issue_number}: {issue_title}
{issue_body}

Generate the file changes needed to implement this request. Output ONLY valid JSON with no other text:
{{
  "files": [
    {{
      "path": "relative/path/to/file",
      "content": "complete file content"
    }}
  ],
  "commit_message": "concise description under 72 chars"
}}

Rules:
- Output JSON only — no markdown fences, no explanation
- Always provide the complete file content (not diffs)
- Keep changes focused on exactly what the issue requests
- Follow SvelteKit and TypeScript conventions
- Avoid adding heavy npm dependencies (keep the bundle small)"""

message = client.messages.create(
    model="claude-sonnet-4-6",
    max_tokens=4096,
    messages=[{"role": "user", "content": prompt}],
)

result = json.loads(message.content[0].text)

for file_info in result["files"]:
    path = file_info["path"]
    dir_path = os.path.dirname(path)
    if dir_path:
        os.makedirs(dir_path, exist_ok=True)
    with open(path, "w") as f:
        f.write(file_info["content"])
    print(f"Updated: {path}")

commit_message = result["commit_message"]

subprocess.run(["git", "config", "user.name", "Claude Bot"], check=True)
subprocess.run(
    ["git", "config", "user.email", "claude-bot@users.noreply.github.com"], check=True
)
subprocess.run(["git", "add", "-A"], check=True)
subprocess.run(
    ["git", "commit", "-m", f"feat: {commit_message}\n\nCloses #{issue_number}"],
    check=True,
)
subprocess.run(["git", "push"], check=True)
print(f"Done — pushed changes for issue #{issue_number}")
