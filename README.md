# CopilotKit Agent MVP UI

This is a Next.js frontend application connected to your CopilotKit backend agent.

## Prerequisites

1.  **Node.js**: You need Node.js installed to run this project.
    -   Download and install from: [https://nodejs.org/](https://nodejs.org/) (LTS version recommended).
    -   Verify installation by running `node -v` and `npm -v` in your terminal.

2.  **Running Agent**: Ensure your backend agent is running and accessible at `http://0.0.0.0:8001`.
    -   This project is configured to talk to `http://0.0.0.0:8001/copilotkit`.
    -   If your agent uses a different endpoint (e.g., just `/` or `/api/copilot`), you will need to update `app/layout.tsx`.

## Installation

1.  Open a terminal in this project directory.
2.  Install the dependencies:
    ```bash
    npm install
    ```

## Running the Project

1.  Start the development server:
    ```bash
    npm run dev
    ```
2.  Open your browser and navigate to [http://localhost:3000](http://localhost:3000).
3.  You should see the "CopilotKit Agent MVP" page and a sidebar on the right.
4.  Type a message in the chat sidebar to interact with your agent.

## Troubleshooting

-   **Connection Errors**: If the chat says it cannot connect:
    -   Check if your agent is running.
    -   Check the browser console (Right-click -> Inspect -> Console) for network errors.
    -   Verify the `runtimeUrl` in `app/layout.tsx`. If your agent exposes `http://0.0.0.0:8001/openapi.json`, it's likely the runtime endpoint is `http://0.0.0.0:8001/copilotkit` (default for Python SDK) or similar.
-   **Port Conflicts**: If port 3000 is busy, `npm run dev` might start on 3001. Check the terminal output.
