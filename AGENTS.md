# Agent Guidelines

## Development Principles
- Prioritize a working hackathon MVP over production-level complexity.
- Keep code simple, readable, and maintainable.
- Avoid overengineering, unnecessary abstractions, and speculative features.
- Keep changes focused on the requested task.
- Use English for code, comments, and documentation.

## Documentation
- Keep documentation concise and organized.
- Do not create additional documentation unless explicitly requested.
- Avoid duplicating information across documents.
- Use README.md for the project overview and docs/ for technical documentation.
- Update existing documentation when relevant decisions or behavior change.

## Data and Databricks
- Use synthetic transaction data for development and demos.
- Never commit real banking data, credentials, or secrets.
- Prefer meaningful use of Databricks where appropriate.
- Verify Databricks feature availability before relying on specific services or AI models.

## Workflow
- Follow the established project structure.
- Add focused tests for implemented logic when appropriate.
- Verify relevant changes and clearly report anything not tested.
- Do not commit, push, or deploy unless explicitly requested.
- Keep final summaries brief: changes made, verification, and blockers.
