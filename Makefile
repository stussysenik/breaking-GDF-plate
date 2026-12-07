.PHONY: dev web solve test help

# Deps come from whichever python3 is active (pyenv, venv, system). Point this
# at another environment's site-packages only when that is where they live.
PYTHONPATH_EXTRA ?= $(PWD)/packages/bf/src
PYTHON ?= python3
PORT ?= 8765
HOST ?= 127.0.0.1

help:
	@echo "Targets:"
	@echo "  make dev    - live workbench with /solve (bf serve)"
	@echo "  make web    - static web only (no live solve)"
	@echo "  make solve  - bake records.json"
	@echo "  make test   - run bf tests"

dev:
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(PYTHON) -m bf serve --host $(HOST) --port $(PORT) --dir apps/web

web:
	$(PYTHON) -m http.server $(PORT) --bind $(HOST) --directory apps/web

solve:
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(PYTHON) -m bf web --out apps/web/records.json

test:
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(PYTHON) -m pytest packages/bf/tests -q
