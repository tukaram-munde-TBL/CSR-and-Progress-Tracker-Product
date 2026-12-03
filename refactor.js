const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src', 'pages');

function processFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf-8');
    let original = content;
    
    if (content.includes('clientId') || content.includes('ngoId') || content.includes('companyId')) {
        // Add import
        if (!content.includes('AuthContext')) {
            // Find last import
            const importMatch = content.match(/import .*?;/g);
            if (importMatch && importMatch.length > 0) {
                const lastImport = importMatch[importMatch.length - 1];
                let relativePath = '../../contexts/AuthContext';
                if (filePath.includes('pages\\admin') || filePath.includes('pages\\company') || filePath.includes('pages\\ngo')) {
                    relativePath = '../../contexts/AuthContext';
                } else if (filePath.includes('pages\\')) {
                    relativePath = '../contexts/AuthContext';
                }
                content = content.replace(lastImport, lastImport + `\nimport { useAuth } from '${relativePath}';`);
            }
        }
        
        // Handle clientId
        content = content.replace(/const\s+\{\s*clientId(?:\s*:\s*companyId)?\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { userProfile } = useAuth();\n  const companyId = userProfile?.company_id;');
            
        content = content.replace(/const\s+\{\s*clientId(?:\s*:\s*companyId)?\s*,\s*projectId\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { projectId } = useParams<{ projectId: string }>();\n  const { userProfile } = useAuth();\n  const companyId = userProfile?.company_id;');

        content = content.replace(/const\s+\{\s*clientId(?:\s*:\s*companyId)?\s*,\s*ngoId\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { ngoId } = useParams<{ ngoId: string }>();\n  const { userProfile } = useAuth();\n  const companyId = userProfile?.company_id;');

        content = content.replace(/const\s+\{\s*clientId(?:\s*:\s*companyId)?\s*,\s*requestId\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { requestId } = useParams<{ requestId: string }>();\n  const { userProfile } = useAuth();\n  const companyId = userProfile?.company_id;');

        // Handle ngoId alone
        content = content.replace(/const\s+\{\s*ngoId\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { userProfile } = useAuth();\n  const ngoId = userProfile?.ngo_id;');

        // Handle ngoId, projectId
        content = content.replace(/const\s+\{\s*ngoId\s*,\s*projectId\s*\}\s*=\s*useParams<.*?>\(\);/g, 
            'const { projectId } = useParams<{ projectId: string }>();\n  const { userProfile } = useAuth();\n  const ngoId = userProfile?.ngo_id;');
            
        // Handle unused useParams imports if we removed the only usage
        if (content.includes('useParams') && !content.includes('useParams(')) {
            content = content.replace(/,\s*useParams\s*/g, ' ');
            content = content.replace(/useParams,\s*/g, '');
        }

        if (original !== content) {
            fs.writeFileSync(filePath, content);
            console.log('Updated', filePath);
        }
    }
}

function walkSync(currentDirPath, callback) {
    fs.readdirSync(currentDirPath).forEach(function (name) {
        var filePath = path.join(currentDirPath, name);
        var stat = fs.statSync(filePath);
        if (stat.isFile() && filePath.endsWith('.tsx')) {
            callback(filePath);
        } else if (stat.isDirectory()) {
            walkSync(filePath, callback);
        }
    });
}

walkSync(srcDir, processFile);
