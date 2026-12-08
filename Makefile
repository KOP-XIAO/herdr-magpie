.DEFAULT_GOAL := check
.PHONY: check

check:
	HM_REQUIRE_UPDATERS=1 node --test tests/*.test.mjs
	bash scripts/release-check.sh
