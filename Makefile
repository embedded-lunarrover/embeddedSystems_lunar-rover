# embeddedSystems_lunar-rover — commands for Stage 00 (setup), Stage 02 (model check), Stage 03 (verification),
# Stage 04 (code generation) and Stage 05 (simulation and model-change demonstration).
# Override tools on the command line, e.g.  make setup PYTHON=python3.12
#                                           make verify VERIFYTA=/path/to/verifyta
#                                           make generate ITEMIS_CREATE_APP="/path/to/itemis CREATE.app"

# First Python >= 3.10 found on PATH (pytest 9 requires 3.10+).
PYTHON ?= $(shell for p in python3.14 python3.13 python3.12 python3.11 python3.10; do command -v $$p && break; done)
VENV   := .venv
VPY    := $(VENV)/bin/python
VERIFYTA ?= $(shell command -v verifyta)
export VERIFYTA

.PHONY: help setup check test verify-smoke check-model verify generate simulate model-change-demo

help: ## Show available commands
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-13s %s\n", $$1, $$2}'

setup: ## Create .venv and install dev dependencies (pytest)
	@test -n "$(PYTHON)" || { echo "ERROR: no Python >= 3.10 found; pass PYTHON=..."; exit 1; }
	@test -x $(VPY) || $(PYTHON) -m venv $(VENV)
	$(VPY) -m pip install --quiet --upgrade pip
	$(VPY) -m pip install --quiet --group dev
	@$(VPY) -m pytest --version

check: ## Report tool versions and prerequisites (fails if any is missing)
	@status=0; \
	printf "python (venv): "; $(VPY) --version 2>/dev/null || { echo "MISSING (run make setup)"; status=1; }; \
	printf "pytest:        "; $(VPY) -m pytest --version 2>/dev/null || { echo "MISSING (run make setup)"; status=1; }; \
	printf "git:           "; git --version || status=1; \
	printf "make:          "; $(MAKE) --version | head -1; \
	printf "verifyta:      "; if [ -n "$(VERIFYTA)" ]; then "$(VERIFYTA)" --version 2>&1 | grep -m1 UPPAAL || { echo "NOT RUNNABLE ($(VERIFYTA))"; status=1; }; else echo "MISSING (see README: UPPAAL)"; status=1; fi; \
	for f in reference/assignment.pdf reference/reference.pdf; do \
	  printf "%-15s" "$$f:"; [ -f $$f ] && echo " ok" || { echo " MISSING"; status=1; }; done; \
	exit $$status

test: ## Run the pytest suite
	$(VPY) -m pytest

verify-smoke: ## Run a real verifyta check on the generic smoke model
	$(VPY) verification/verify_smoke.py

check-model: ## Parse and type-check the rover model with verifyta (no properties)
	$(VPY) verification/check_model.py

verify: ## Verify all properties of the rover model and the faulty variant with verifyta
	$(VPY) verification/verify_model.py

generate: ## Generate the Python controllers in generated/ from models/itemis/*.ysc (itemis CREATE, headless)
	$(VPY) generator/run_scc.py

simulate: ## Run closed-loop simulation scenarios S1-S11 against generated/ and write results/simulation.{log,json}
	$(VPY) simulation/run_scenarios.py

model-change-demo: ## Run end-to-end WATCHDOG_TIMEOUT 3->4 demonstration (UPPAAL + itemis CREATE + simulation)
	$(VPY) simulation/demo_model_change.py
