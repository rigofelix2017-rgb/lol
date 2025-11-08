// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TippingWithTokens is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    struct TokenInfo {
        string symbol;
        string name;
        uint8 decimals;
        bool isAllowed;
    }

    struct PlayerStats {
        uint256 tipped;
        uint256 received;
        uint256 pending;
    }

    // State variables
    mapping(address => bool) public admins;
    mapping(address => TokenInfo) public tokenInfo;
    address[] public allowedTokens;
    mapping(address => PlayerStats) public playerStats;
    mapping(address => mapping(address => uint256)) public pendingWithdrawals; // player => token => amount
    
    uint256 public totalTipsCount;
    uint256 public totalVolume; // ETH equivalent volume

    // Events
    event TipSent(
        address indexed from,
        address indexed to,
        address token,
        uint256 amount,
        string message,
        uint256 timestamp
    );
    
    event TipWithdrawn(
        address indexed recipient,
        uint256 amount,
        uint256 timestamp
    );
    
    event TokenAdded(
        address indexed token,
        string symbol,
        string name,
        uint8 decimals
    );
    
    event TokenRemoved(address indexed token);
    event AdminAdded(address indexed admin);
    event AdminRemoved(address indexed admin);

    modifier onlyAdmin() {
        require(admins[msg.sender] || msg.sender == owner(), "Not an admin");
        _;
    }

    modifier onlyAllowedToken(address token) {
        require(tokenInfo[token].isAllowed, "Token not allowed");
        _;
    }

    constructor() Ownable(msg.sender) {
        // Contract deployer is the first admin
        admins[msg.sender] = true;
        
        // Add ETH as default allowed "token" (address 0)
        tokenInfo[address(0)] = TokenInfo({
            symbol: "ETH",
            name: "Ethereum",
            decimals: 18,
            isAllowed: true
        });
        allowedTokens.push(address(0));
        
        emit AdminAdded(msg.sender);
        emit TokenAdded(address(0), "ETH", "Ethereum", 18);
    }

    // ============ Admin Management ============

    function addAdmin(address admin) external onlyAdmin {
        require(admin != address(0), "Invalid admin address");
        require(!admins[admin], "Already an admin");
        
        admins[admin] = true;
        emit AdminAdded(admin);
    }

    function removeAdmin(address admin) external onlyAdmin {
        require(admin != address(0), "Invalid admin address");
        require(admins[admin], "Not an admin");
        require(admin != owner(), "Cannot remove contract owner");
        
        admins[admin] = false;
        emit AdminRemoved(admin);
    }

    function isAdmin(address user) external view returns (bool) {
        return admins[user] || user == owner();
    }

    // ============ Token Management ============

    function addToken(
        address token,
        string memory symbol,
        string memory name,
        uint8 decimals
    ) external onlyAdmin {
        require(token != address(0), "Use address(0) for ETH");
        require(!tokenInfo[token].isAllowed, "Token already allowed");
        require(bytes(symbol).length > 0, "Symbol cannot be empty");
        require(bytes(name).length > 0, "Name cannot be empty");
        
        tokenInfo[token] = TokenInfo({
            symbol: symbol,
            name: name,
            decimals: decimals,
            isAllowed: true
        });
        
        allowedTokens.push(token);
        emit TokenAdded(token, symbol, name, decimals);
    }

    function removeToken(address token) external onlyAdmin {
        require(token != address(0), "Cannot remove ETH");
        require(tokenInfo[token].isAllowed, "Token not in allowlist");
        
        tokenInfo[token].isAllowed = false;
        
        // Remove from allowedTokens array
        for (uint i = 0; i < allowedTokens.length; i++) {
            if (allowedTokens[i] == token) {
                allowedTokens[i] = allowedTokens[allowedTokens.length - 1];
                allowedTokens.pop();
                break;
            }
        }
        
        emit TokenRemoved(token);
    }

    function getAllowedTokens() external view returns (address[] memory) {
        return allowedTokens;
    }

    function getTokenInfo(address token) external view returns (
        string memory symbol,
        string memory name,
        uint8 decimals
    ) {
        require(tokenInfo[token].isAllowed, "Token not allowed");
        TokenInfo memory info = tokenInfo[token];
        return (info.symbol, info.name, info.decimals);
    }

    function isTokenAllowed(address token) external view returns (bool) {
        return tokenInfo[token].isAllowed;
    }

    // ============ Tipping Functions ============

    // ETH tipping (backward compatibility)
    function tip(address recipient, string memory message) external payable nonReentrant {
        require(recipient != address(0), "Invalid recipient");
        require(recipient != msg.sender, "Cannot tip yourself");
        require(msg.value > 0, "Must send ETH");
        
        _processTip(msg.sender, recipient, address(0), msg.value, message);
    }

    // ERC20 token tipping
    function tipToken(
        address token,
        address recipient,
        uint256 amount,
        string memory message
    ) external nonReentrant onlyAllowedToken(token) {
        require(token != address(0), "Use tip() for ETH");
        require(recipient != address(0), "Invalid recipient");
        require(recipient != msg.sender, "Cannot tip yourself");
        require(amount > 0, "Must send positive amount");
        
        // Transfer tokens from sender to contract
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        
        _processTip(msg.sender, recipient, token, amount, message);
    }

    function _processTip(
        address from,
        address to,
        address token,
        uint256 amount,
        string memory message
    ) internal {
        // Update stats
        playerStats[from].tipped += amount;
        playerStats[to].received += amount;
        playerStats[to].pending += amount;
        pendingWithdrawals[to][token] += amount;
        
        totalTipsCount += 1;
        if (token == address(0)) {
            totalVolume += amount; // ETH amount
        }
        // Note: For ERC20 tokens, you'd need a price oracle to convert to ETH equivalent
        
        emit TipSent(from, to, token, amount, message, block.timestamp);
    }

    // ============ Withdrawal Functions ============

    function withdraw() external nonReentrant {
        uint256 ethAmount = pendingWithdrawals[msg.sender][address(0)];
        require(ethAmount > 0, "No ETH to withdraw");
        
        pendingWithdrawals[msg.sender][address(0)] = 0;
        playerStats[msg.sender].pending -= ethAmount;
        
        (bool success, ) = payable(msg.sender).call{value: ethAmount}("");
        require(success, "ETH transfer failed");
        
        emit TipWithdrawn(msg.sender, ethAmount, block.timestamp);
    }

    function withdrawToken(address token) external nonReentrant onlyAllowedToken(token) {
        require(token != address(0), "Use withdraw() for ETH");
        
        uint256 amount = pendingWithdrawals[msg.sender][token];
        require(amount > 0, "No tokens to withdraw");
        
        pendingWithdrawals[msg.sender][token] = 0;
        playerStats[msg.sender].pending -= amount;
        
        IERC20(token).safeTransfer(msg.sender, amount);
        
        emit TipWithdrawn(msg.sender, amount, block.timestamp);
    }

    function withdrawAllTokens() external nonReentrant {
        bool hasWithdrawn = false;
        
        // Withdraw ETH
        uint256 ethAmount = pendingWithdrawals[msg.sender][address(0)];
        if (ethAmount > 0) {
            pendingWithdrawals[msg.sender][address(0)] = 0;
            playerStats[msg.sender].pending -= ethAmount;
            
            (bool success, ) = payable(msg.sender).call{value: ethAmount}("");
            require(success, "ETH transfer failed");
            
            emit TipWithdrawn(msg.sender, ethAmount, block.timestamp);
            hasWithdrawn = true;
        }
        
        // Withdraw all allowed tokens
        for (uint i = 0; i < allowedTokens.length; i++) {
            address token = allowedTokens[i];
            if (token == address(0)) continue; // Skip ETH as we handled it above
            
            uint256 amount = pendingWithdrawals[msg.sender][token];
            if (amount > 0) {
                pendingWithdrawals[msg.sender][token] = 0;
                playerStats[msg.sender].pending -= amount;
                
                IERC20(token).safeTransfer(msg.sender, amount);
                
                emit TipWithdrawn(msg.sender, amount, block.timestamp);
                hasWithdrawn = true;
            }
        }
        
        require(hasWithdrawn, "No tokens to withdraw");
    }

    // ============ View Functions ============

    function getPlayerStats(address player) external view returns (
        uint256 tipped,
        uint256 received,
        uint256 pending
    ) {
        PlayerStats memory stats = playerStats[player];
        return (stats.tipped, stats.received, stats.pending);
    }

    function getGlobalStats() external view returns (
        uint256 tipsCount,
        uint256 volume
    ) {
        return (totalTipsCount, totalVolume);
    }

    function getPendingWithdrawal(address player, address token) external view returns (uint256) {
        return pendingWithdrawals[player][token];
    }

    function getAllPendingWithdrawals(address player) external view returns (
        address[] memory tokens,
        uint256[] memory amounts
    ) {
        uint256 count = 0;
        
        // Count non-zero balances
        for (uint i = 0; i < allowedTokens.length; i++) {
            if (pendingWithdrawals[player][allowedTokens[i]] > 0) {
                count++;
            }
        }
        
        tokens = new address[](count);
        amounts = new uint256[](count);
        
        uint256 index = 0;
        for (uint i = 0; i < allowedTokens.length; i++) {
            address token = allowedTokens[i];
            uint256 amount = pendingWithdrawals[player][token];
            if (amount > 0) {
                tokens[index] = token;
                amounts[index] = amount;
                index++;
            }
        }
        
        return (tokens, amounts);
    }

    // ============ Emergency Functions ============

    function emergencyWithdraw() external onlyOwner {
        // Emergency function to withdraw all ETH (only owner)
        uint256 balance = address(this).balance;
        if (balance > 0) {
            (bool success, ) = payable(owner()).call{value: balance}("");
            require(success, "Emergency ETH transfer failed");
        }
    }

    function emergencyWithdrawToken(address token) external onlyOwner {
        // Emergency function to withdraw all tokens (only owner)
        require(token != address(0), "Use emergencyWithdraw() for ETH");
        
        IERC20 tokenContract = IERC20(token);
        uint256 balance = tokenContract.balanceOf(address(this));
        if (balance > 0) {
            tokenContract.safeTransfer(owner(), balance);
        }
    }

    // ============ Receive Function ============

    receive() external payable {
        // Allow contract to receive ETH
    }
}