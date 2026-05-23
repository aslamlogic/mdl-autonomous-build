#!/bin/bash 
#
# trigger-sw-factory.sh
# Single-file injection script to trigger the Software Factory (SW Factory) workflow
# from within a GitHub Codespace.
#
# Usage:
#   1. Copy this file into your Codespace (or create it via the terminal).
#   2. Make it executable: chmod +x trigger-sw-factory.sh
#   3. Edit the CONFIGURATION section below with your repository and workflow details.
#   4. Run: ./trigger-sw-factory.sh
#
# This script performs a complete, safe trigger with authentication checks,
# workflow listing, execution, and monitoring.
#
# Requirements: GitHub CLI (gh) must be installed and authenticated in the Codespace.
#

set -euo pipefail

# ============================================
# CONFIGURATION - EDIT THESE VALUES
# ============================================
REPO="OWNER/REPO"                    # e.g., your-org/your-software-factory-repo
WORKFLOW_FILE="sw-factory.yml"       # or "factory.yml", ".github/workflows/main.yml", etc.
WORKFLOW_NAME="SW Factory"           # Friendly name shown in GitHub UI (optional)
BRANCH="main"                        # Branch to trigger on
TRIGGER_REASON="Triggered from Codespace - $(date '+%Y-%m-%d %H:%M:%S')"

# Optional: Add custom inputs if your workflow supports workflow_dispatch with inputs
# Example: --field environment=staging --field dry_run=false
CUSTOM_INPUTS=""

# ============================================
# FUNCTIONS
# ============================================

print_header() {
    echo "=============================================="
    echo "  SW Factory Trigger - Single File Injection"
    echo "=============================================="
    echo "Repository : $REPO"
    echo "Workflow   : $WORKFLOW_FILE"
    echo "Branch     : $BRANCH"
    echo "Timestamp  : $(date)"
    echo "=============================================="
    echo
}

check_prerequisites() {
    echo "[1/5] Checking prerequisites..."

    if ! command -v gh &> /dev/null; then
        echo "ERROR: GitHub CLI (gh) is not installed in this Codespace."
        echo "Please install it or use a Codespace template that includes gh."
        exit 1
    fi

    if ! gh auth status &> /dev/null; then
        echo "ERROR: You are not authenticated with GitHub CLI."
        echo "Run: gh auth login"
        exit 1
    fi

    echo "✓ GitHub CLI is installed and authenticated."
    echo
}

list_workflows() {
    echo "[2/5] Listing available workflows in $REPO..."
    gh workflow list --repo "$REPO" || {
        echo "WARNING: Could not list workflows. Check repository name and permissions."
    }
    echo
}

trigger_workflow() {
    echo "[3/5] Triggering Software Factory workflow..."

    # Build the command
    CMD="gh workflow run \"$WORKFLOW_FILE\" --repo \"$REPO\" --ref \"$BRANCH\""

    if [[ -n "$CUSTOM_INPUTS" ]]; then
        CMD="$CMD $CUSTOM_INPUTS"
    fi

    echo "Executing: $CMD"
    echo

    if eval "$CMD"; then
        echo "✓ Workflow triggered successfully."
    else
        echo "ERROR: Failed to trigger workflow."
        echo "Possible causes:"
        echo "  - Workflow file does not exist or lacks 'workflow_dispatch' trigger"
        echo "  - Insufficient permissions (need 'workflows: write')"
        echo "  - Repository name or branch is incorrect"
        exit 1
    fi
    echo
}

monitor_run() {
    echo "[4/5] Monitoring recent workflow runs..."

    # Get the latest run ID
    RUN_ID=$(gh run list --repo "$REPO" --workflow="$WORKFLOW_FILE" --limit 1 --json databaseId --jq '.[0].databaseId' 2>/dev/null || echo "")

    if [[ -n "$RUN_ID" ]]; then
        echo "Latest run ID: $RUN_ID"
        echo "View in browser: https://github.com/$REPO/actions/runs/$RUN_ID"
        echo
        echo "Would you like to watch the run live? (y/N)"
        read -r -t 10 response || response="n"

        if [[ "$response" =~ ^[Yy]$ ]]; then
            echo "[5/5] Watching run $RUN_ID (press Ctrl+C to stop)..."
            gh run watch "$RUN_ID" --repo "$REPO"
        else
            echo "Skipping live monitoring. You can check status later with:"
            echo "  gh run list --repo $REPO --workflow $WORKFLOW_FILE"
        fi
    else
        echo "Could not retrieve run ID. Check GitHub UI for status."
    fi
    echo
}

# ============================================
# MAIN EXECUTION
# ============================================

main() {
    print_header
    check_prerequisites
    list_workflows
    trigger_workflow
    monitor_run

    echo "=============================================="
    echo "  SW Factory trigger completed successfully."
    echo "  Single file injection process finished."
    echo "=============================================="
}

main "$@"
