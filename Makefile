.PHONY: setup dev web solve test help

UV ?= uv
PYTHON ?= python3
PORT ?= 8765
HOST ?= 127.0.0.1
VENV := .venv
BF_PYTHON := $(VENV)/bin/python
PYTHONPATH_EXTRA ?= $(PWD)/packages/bf/src

help:
	@echo "Targets:"
	@echo "  make setup  - create/sync repo-local .venv with uv"
	@echo "  make dev    - live workbench with /solve (bf serve)"
	@echo "  make web    - static web only (no live solve)"
	@echo "  make solve  - bake records.json"
	@echo "  make test   - run bf tests"

setup:
	$(UV) venv $(VENV) --python $(PYTHON)
	$(UV) pip install --python $(BF_PYTHON) -e "packages/bf[dev]"

dev: setup
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(BF_PYTHON) -m bf serve --host $(HOST) --port $(PORT) --dir apps/web

web:
	$(PYTHON) -m http.server $(PORT) --bind $(HOST) --directory apps/web

solve: setup
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(BF_PYTHON) -m bf web --out apps/web/records.json

test: setup
	PYTHONPATH="$(PYTHONPATH_EXTRA):$$PYTHONPATH" $(BF_PYTHON) -m pytest packages/bf/tests -q
