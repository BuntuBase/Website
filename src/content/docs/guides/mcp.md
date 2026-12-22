---
title: "MCP server"
description: "A Model Context Protocol server for every project, with tools generated from its tables, functions and Edge Functions."
---

[MCP](https://modelcontextprotocol.io) lets AI agents use tools. Every BuntuBase project has an MCP server at `/v1/projects/{ref}/mcp`, using Streamable HTTP, whose tools are generated from the project. Change the schema and the tool list changes with it.

## Turn it on

It is **off until an admin turns it on** under **Integrations > MCP**. When it is off the endpoint answers every call with `403`. It starts **read only**, which hides and refuses every tool that can change data, including Edge Functions and volatile functions. You can switch off any group of tools, or any single tool.

## Connect an agent

Authenticate with an API key in the `apikey` header. A Private key reaches every tool; a Public key reaches only tables and functions, under row level security. The MCP page shows ready snippets for Claude Code, Claude Desktop, Cursor and VS Code. For Claude Code it looks like this:

```bash
claude mcp add --transport http buntubase-<ref> \
  https://base.example.com/v1/projects/<ref>/mcp \
  --header "apikey: YOUR_API_KEY"
```

Clients that support OAuth can instead use the project's own [OAuth server](/docs/guides/social-login/#buntubase-as-an-identity-provider): a Bearer token of an end user is accepted, the call runs as that user with RLS, and tools that need the Private key stay hidden. An unauthenticated call answers `401` with a `WWW-Authenticate` header that points to the protected resource metadata, which is how OAuth clients find the issuer.

## What the tools are

| Tool | Generated for |
|---|---|
| `select_`, `insert_`, `update_`, `delete_` | Each table. A view only gets `select_`. |
| `rpc_` | Each function in `public`. |
| `fn_` | Each enabled Edge Function. |
| `list_tables` | Describes tables and views with columns, foreign keys, RLS state and policies. A good first call. |
| `execute_sql`, `execute_sql_write` | Run SQL, read only and write. |
| `get_logs` | Read the project's logs. |
| `apply_migration`, `list_migrations` | Change the schema as one named migration in one transaction, and list the history. |
| `describe_table`, `list_extensions`, `enable_extension` | Look at and extend the database. |
| `get_advisors` | Find schema risks, such as tables without RLS. |
| `generate_types` | TypeScript types for the schema. |
| Functions and storage tools | Manage Edge Functions, their secrets and buckets. |
| `list_cron_jobs`, `create_cron_job`, `update_cron_job`, `delete_cron_job`, `run_cron_job`, `get_cron_runs` | Manage [Cron Jobs](/docs/guides/cron-jobs/) and read how their runs went. |

The **Tools** list on the MCP page shows every tool with its name, whether it writes, and whether it needs the Private key, and lets you search and switch them.

## Safety

Calls go through the same handlers as the REST API, the SQL editor and the functions gateway, so row level security, quotas and request logs apply to an agent like any other client. MCP calls appear in the request logs as the `mcp` service.

`apply_migration` writes to the same history as the dashboard and the command line. If an agent changes the schema, pull the migration into git with `buntubase migrations pull`.

`buntubase init` writes instructions for coding agents into `AGENTS.md`, including where the project's MCP server is and which commands to leave to a person. See [AI agents and CI](/docs/cli/init/).
