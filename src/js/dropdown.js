document.addEventListener('DOMContentLoaded', () => {
  // Initialize every dropdown block at once so they share the same helpers.
  const dropdowns = Array.from(document.querySelectorAll('.dropdown-block'));
  const formControllers = new Map();

  if (!dropdowns.length) {
    return;
  }

  // Apply visual state + aria flags to a specific dropdown.
  const setDropdownState = (dropdown, isOpen) => {
    dropdown.classList.toggle('dropdown-block--active', isOpen);

    const input = dropdown.querySelector('.dropdown-block__input');
    const list = dropdown.querySelector('.dropdown-block__list');

    if (!isOpen && list && list.contains(document.activeElement)) {
      // Ensure focus lives outside of aria-hidden region to avoid accessibility warnings.
      if (input) {
        input.focus();
      } else {
        dropdown.focus?.();
      }
    }

    if (input) {
      input.setAttribute('aria-expanded', String(isOpen));
    }

    if (list) {
      list.setAttribute('aria-hidden', String(!isOpen));
    }
  };

  // Collapse every dropdown except the one that should stay open.
  const closeAllDropdowns = (exceptDropdown = null) => {
    dropdowns.forEach(dropdown => {
      if (dropdown !== exceptDropdown) {
        setDropdownState(dropdown, false);
      }
    });
  };

  const registerFormController = (form, controller) => {
    if (!form) {
      return;
    }

    if (!formControllers.has(form)) {
      formControllers.set(form, []);

      form.addEventListener('reset', () => {
        window.requestAnimationFrame(() => {
          const controllers = formControllers.get(form);

          if (controllers) {
            controllers.forEach(ctrl => ctrl.restoreDefaultState());
          }
        });
      });
    }

    formControllers.get(form).push(controller);
  };

  dropdowns.forEach(dropdown => {
    // Cache commonly used elements once per dropdown.
    const inputWrap = dropdown.querySelector('.dropdown-block__input-wrap');
    const input = dropdown.querySelector('.dropdown-block__input');
    const list = dropdown.querySelector('.dropdown-block__list');

    if (!inputWrap || !input || !list) {
      return;
    }

    const resetButton = dropdown.querySelector('.dropdown-block__list-reset');
    const items = Array.from(dropdown.querySelectorAll('.dropdown-block__item'));
    const isMultiple = dropdown.classList.contains('dropdown-block--multiple');
    // Helpers keep all formatting rules in one place.
    const getDisplayValue = item => (item?.textContent || '').trim();
    const getOptionValue = item => item?.dataset?.val ?? getDisplayValue(item);
    const getSelectedItems = () => items.filter(item => item.classList.contains('dropdown-block__item--active'));
    const getSelectionValues = () => getSelectedItems().map(getOptionValue);

    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-hidden', 'true');

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-autocomplete', 'none');
    input.setAttribute('aria-expanded', 'false');

    // Make dropdown items accessible to screen readers but not tabbable by default.
    items.forEach(item => {
      item.setAttribute('tabindex', '-1');
      item.setAttribute('role', 'option');
    });

    const clearItemState = () => {
      items.forEach(item => item.classList.remove('dropdown-block__item--active'));
    };

    // Compose comma-separated display/data values to mimic native <select multiple>.
    const updateInputFromSelection = () => {
      const selectedItems = getSelectedItems();
      const displayValues = selectedItems.map(getDisplayValue).filter(Boolean);
      const optionValues = selectedItems.map(getOptionValue).filter(Boolean);
      const displayString = displayValues.join(', ');
      const valueString = optionValues.join(',');

      input.value = displayString;

      if (valueString) {
        input.setAttribute('data-value', valueString);
      } else {
        input.removeAttribute('data-value');
      }
    };

    // Emit bubbling events so form listeners react to programmatic changes.
    const emitValueChange = () => {
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    // Mark chosen item, mirror it into the readonly input, optionally emit events.
    const selectItem = (item, { triggerEvents = true, close = !isMultiple } = {}) => {
      if (!item) {
        return;
      }

      // In multi-mode toggle selection, otherwise behave like radio buttons.
      if (isMultiple) {
        item.classList.toggle('dropdown-block__item--active');
      } else {
        clearItemState();
        item.classList.add('dropdown-block__item--active');
      }

      updateInputFromSelection();

      if (triggerEvents) {
        emitValueChange();
      }

      if (close) {
        setDropdownState(dropdown, false);
      }
    };
    // Reset visual + form state (e.g., when pressing the reset button).
    const clearSelection = ({ triggerEvents = true } = {}) => {
      clearItemState();
      updateInputFromSelection();

      if (triggerEvents) {
        emitValueChange();
      }
    };

    // Move focus through list items in a loop (for keyboard navigation).
    const focusItem = index => {
      if (!items.length) {
        return;
      }

      const normalizedIndex = ((index % items.length) + items.length) % items.length;
      items[normalizedIndex].focus();
    };

    const toggleDropdown = () => {
      const isOpen = dropdown.classList.contains('dropdown-block--active');

      if (isOpen) {
        setDropdownState(dropdown, false);
      } else {
        closeAllDropdowns(dropdown);
        setDropdownState(dropdown, true);
      }
    };

    // Open/close on click anywhere inside the input wrapper (including arrow).
    inputWrap.addEventListener('click', event => {
      event.preventDefault();
      toggleDropdown();
    });

    // Input listens for keyboard shortcuts that mimic <select>.
    input.addEventListener('keydown', event => {
      switch (event.key) {
        case 'Enter':
        case ' ':
          event.preventDefault();
          toggleDropdown();
          break;
        case 'ArrowDown': {
          event.preventDefault();

          if (!dropdown.classList.contains('dropdown-block--active')) {
            closeAllDropdowns(dropdown);
            setDropdownState(dropdown, true);
          }

          const activeItem = dropdown.querySelector('.dropdown-block__item--active');
          const currentIndex = activeItem ? items.indexOf(activeItem) : -1;

          focusItem(currentIndex + 1);
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();

          if (!dropdown.classList.contains('dropdown-block--active')) {
            closeAllDropdowns(dropdown);
            setDropdownState(dropdown, true);
          }

          const activeItem = dropdown.querySelector('.dropdown-block__item--active');
          const currentIndex = activeItem ? items.indexOf(activeItem) : 0;

          focusItem(currentIndex - 1);
          break;
        }
        case 'Escape':
          setDropdownState(dropdown, false);
          break;
        default:
          break;
      }
    });

    // Each option handles both mouse and keyboard interactions.
    items.forEach((item, index) => {
      item.addEventListener('click', event => {
        event.preventDefault();
        selectItem(item);
      });

      item.addEventListener('keydown', event => {
        switch (event.key) {
          case 'Enter':
          case ' ':
            event.preventDefault();
            selectItem(item);
            input.focus();
            break;
          case 'ArrowDown':
            event.preventDefault();
            focusItem(index + 1);
            break;
          case 'ArrowUp':
            event.preventDefault();
            focusItem(index - 1);
            break;
          case 'Escape':
            event.preventDefault();
            setDropdownState(dropdown, false);
            input.focus();
            break;
          default:
            break;
        }
      });
    });

    if (resetButton) {
      resetButton.addEventListener('click', event => {
        event.preventDefault();
        clearSelection();
        setDropdownState(dropdown, false);
        input.focus();
      });
    }

    // Sync initial state: use pre-marked active node, input value, or blank.
    // Restore state from markup (pre-set active items from server render).
    const initFromActiveClasses = () => {
      const activeItems = items.filter(item => item.classList.contains('dropdown-block__item--active'));

      if (!activeItems.length) {
        return false;
      }

      if (isMultiple) {
        updateInputFromSelection();
        return true;
      }

      selectItem(activeItems[0], { triggerEvents: false, close: false });
      return true;
    };

    // Restore state from stored value (useful when pre-filling forms).
    const initFromInputValue = () => {
      const rawValue = (input.getAttribute('data-value') || input.value || '').trim();

      if (!rawValue) {
        return false;
      }

      if (isMultiple) {
        const presetValues = rawValue.split(',').map(value => value.trim()).filter(Boolean);

        if (!presetValues.length) {
          return false;
        }

        clearItemState();

        presetValues.forEach(value => {
          const match = items.find(item => {
            const displayValue = getDisplayValue(item);
            const optionValue = getOptionValue(item);

            return displayValue === value || optionValue === value;
          });

          if (match) {
            match.classList.add('dropdown-block__item--active');
          }
        });

        updateInputFromSelection();
        return true;
      }

      const preset = items.find(item => {
        const displayValue = getDisplayValue(item);
        const optionValue = getOptionValue(item);

        return displayValue === rawValue || optionValue === rawValue;
      });

      if (preset) {
        selectItem(preset, { triggerEvents: false, close: false });
        return true;
      }

      return false;
    };

    if (!initFromActiveClasses() && !initFromInputValue()) {
      clearSelection({ triggerEvents: false });
    }

    const defaultSelectedValues = getSelectionValues();

    const restoreDefaultState = () => {
      clearSelection({ triggerEvents: false });

      if (defaultSelectedValues.length) {
        if (isMultiple) {
          defaultSelectedValues.forEach(value => {
            const match = items.find(item => getOptionValue(item) === value);

            if (match) {
              match.classList.add('dropdown-block__item--active');
            }
          });

          updateInputFromSelection();
        } else {
          const match = items.find(item => getOptionValue(item) === defaultSelectedValues[0]);

          if (match) {
            selectItem(match, { triggerEvents: false, close: false });
          } else {
            updateInputFromSelection();
          }
        }
      } else {
        updateInputFromSelection();
      }

      emitValueChange();
      setDropdownState(dropdown, false);
    };

    registerFormController(dropdown.closest('form'), { restoreDefaultState });
  });

  // Clicking outside collapses any open dropdown.
  document.addEventListener('click', event => {
    const dropdown = event.target.closest('.dropdown-block');

    if (!dropdown) {
      closeAllDropdowns();
    }
  });

  // Global Escape shortcut closes everything at once.
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeAllDropdowns();
    }
  });
});



