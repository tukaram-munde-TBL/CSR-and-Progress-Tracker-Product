import os

directory = r'C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\public\gantt'

replacements = {
    ".from('projects')": ".from('gantt_projects')",
    ".from('tasks')": ".from('gantt_tasks')",
    ".from('time_logs')": ".from('gantt_time_logs')",
    ".from('expenses')": ".from('gantt_expenses')",
    ".from('client_roadmap')": ".from('gantt_client_roadmap')",
    ".from('map_markers')": ".from('gantt_map_markers')",
    ".from('mom_meetings')": ".from('gantt_mom_meetings')",
    ".from('mom_action_items')": ".from('gantt_mom_action_items')",
    ".from('mom_dropdown_options')": ".from('gantt_mom_dropdown_options')",
    ".from('client_bg_images')": ".from('gantt_client_bg_images')",
    ".from('client_evolutions')": ".from('gantt_client_evolutions')",
    ".from('organizations')": ".from('gantt_organizations')",
    ".from('clients')": ".from('companies')",
    
    '.from("projects")': '.from("gantt_projects")',
    '.from("tasks")': '.from("gantt_tasks")',
    '.from("time_logs")': '.from("gantt_time_logs")',
    '.from("expenses")': '.from("gantt_expenses")',
    '.from("client_roadmap")': '.from("gantt_client_roadmap")',
    '.from("map_markers")': '.from("gantt_map_markers")',
    '.from("mom_meetings")': '.from("gantt_mom_meetings")',
    '.from("mom_action_items")': '.from("gantt_mom_action_items")',
    '.from("mom_dropdown_options")': '.from("gantt_mom_dropdown_options")',
    '.from("client_bg_images")': '.from("gantt_client_bg_images")',
    '.from("client_evolutions")': '.from("gantt_client_evolutions")',
    '.from("organizations")': '.from("gantt_organizations")',
    '.from("clients")': '.from("companies")',

    # Handle joins in select queries
    "clients(name)": "companies(name)",
    "clients(id, name)": "companies(id, name)",
    ".clients.name": ".companies.name",
    "?.clients?.name": "?.companies?.name"
}

def replace_in_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original = content
    for old, new in replacements.items():
        content = content.replace(old, new)
        
    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated {filepath}")

for root, dirs, files in os.walk(directory):
    for file in files:
        if file.endswith('.js') or file.endswith('.html'):
            replace_in_file(os.path.join(root, file))

print("Replacements complete!")
