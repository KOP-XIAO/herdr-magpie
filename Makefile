.DEFAULT_GOAL := check
.PHONY: check release-check

# quality gate for a working tree: syntax, JSON, docs and tests (no release state)
check:
	bash scripts/release-check.sh --ci

# the full pre-release gate, for a clean committed tree
release-check:
	bash scripts/release-check.sh
