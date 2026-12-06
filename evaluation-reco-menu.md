# Re&Co customer menu

## Anti-Pattern Verdict

Minor Issues

## Priority Issues

### Major

**Category arrow keys move focus without changing the selected category**

- **What happens:** The category buttons expose a pressed state and respond to arrow keys by moving focus only, while the product panel remains bound to the previously selected category.
- **Why it matters:** A keyboard user can land on a category without seeing its products and cannot reliably tell which category is active.
- **Breaks:** Consistency and standards, and recognition rather than recall.
- **Change:** Use tablist semantics with the selected tab exposed to assistive technology and arrow-key activation moving both focus and selection together.

**A known product can only be found by browsing every category**

- **What happens:** The menu contains expanded categories and items, but the only discovery mechanism is sequential category browsing.
- **Why it matters:** A returning customer who knows an item name must inspect category after category instead of going directly to the item.
- **Breaks:** Recognition rather than recall, and flexibility and efficiency of use.
- **Change:** Add a labelled menu search with a visible clear action, a result count, and an empty state that returns the customer to browsing.

**Demo ratings look like verified customer evidence**

- **What happens:** Product cards present numeric ratings and review counts immediately beside each product while the only nearby qualification is the section-level sample-menu label.
- **Why it matters:** A customer can reasonably read invented counts as evidence other customers bought and rated the item.
- **Breaks:** Match between the system and the real world.
- **Change:** Identify ratings as demo values in the accessible product information until a server-owned review aggregate replaces them.

### Minor

**Customizable products use the same visible affordance as direct-add products**

- **What happens:** Products with required or optional choices and products that add immediately both show only a plus control.
- **Why it matters:** The customer cannot predict whether tapping the control adds the item or opens a customization sheet.
- **Breaks:** Visibility of system status.
- **Change:** Add a persistent visible options cue to customizable products while retaining their existing action.

**Hidden category arrows still consume mobile width**

- **What happens:** At small widths, the unavailable scroll button remains invisible but continues to reserve layout space.
- **Why it matters:** Less of the category strip is visible, so customers must use the step control sooner and see less context.
- **Breaks:** Aesthetic and minimalist design.
- **Change:** Collapse the unavailable edge control from the category row while keeping the available control at full touch size.

**Footer links are shorter than the primary touch targets**

- **What happens:** Footer links and the order-status button provide a smaller activation height than the header, category, card, and checkout controls.
- **Why it matters:** One-handed tapping is less forgiving, particularly when the customer is trying to return to ordering quickly.
- **Breaks:** Error prevention.
- **Change:** Bring footer actions to the same minimum touch height used by the rest of the customer flow.

**JavaScript-driven motion does not fully honor reduced motion**

- **What happens:** CSS transitions are reduced by the global preference rule, but sheet, toast, tab centering, and programmatic scrolling still request smooth or animated movement.
- **Why it matters:** Customers who request reduced motion still receive movement in the flows where they are most likely to be oriented or rushed.
- **Breaks:** Flexibility and efficiency of use under real conditions.
- **Change:** Read the reduced-motion preference at each JavaScript-driven transition and scrolling call.

**Long backend product copy can overflow the fixed card panel**

- **What happens:** The information panel is anchored inside a fixed-height card, while product names and descriptions have no line limit.
- **Why it matters:** Longer catalogue copy can cover the price or add control instead of degrading gracefully.
- **Breaks:** Error prevention.
- **Change:** Clamp card titles and descriptions while preserving the full name and description in the product interaction.

## Positive Findings

- The table identity remains visible in the header, hero, checkout, and tracking surfaces.
- Sold-out products remain recognizable without offering an invalid add action.
- Sheets trap keyboard focus, expose close controls, and support Escape.
- Cart, checkout, live tracking, and ready notifications preserve context without requiring an account.
- The section identifies the catalogue and prices as sample data in the prototype.
